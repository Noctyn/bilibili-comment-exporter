// ==========================================
// 3.5 Network Utilities (Timeout / Retry / Abort)
// ==========================================
const FETCH_TIMEOUT_MS = 15000; // 15 seconds
const MAX_RETRIES = 3;

/**
 * 统一的接口错误：区分「业务错误码 / HTTP 状态 / 是否可重试」。
 * retryable 为 true 时由 withRetry 做指数退避重试，false 时直接向上抛出。
 */
class ApiError extends Error {
    constructor(message, { code = null, status = null, retryable = false } = {}) {
        super(message);
        this.name = 'ApiError';
        this.code = code;
        this.status = status;
        this.retryable = retryable;
    }
}

function isAbortError(err) {
    return !!err && (err.name === 'AbortError' || err.code === 'ABORT_ERR');
}

function abortError() {
    return new DOMException('已取消', 'AbortError');
}

/**
 * 带超时的 fetch，同时支持外部 AbortSignal（用于「取消导出」立即中断在途请求）。
 */
function fetchWithTimeout(url, options = {}, timeoutMs = FETCH_TIMEOUT_MS, externalSignal = null) {
    if (externalSignal && externalSignal.aborted) {
        return Promise.reject(abortError());
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let onExternalAbort = null;

    if (externalSignal) {
        onExternalAbort = () => controller.abort();
        externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
    const cleanup = () => {
        clearTimeout(timer);
        if (externalSignal && onExternalAbort) {
            externalSignal.removeEventListener('abort', onExternalAbort);
        }
    };

    return fetch(url, { ...options, signal: controller.signal })
        .then(response => { cleanup(); return response; })
        .catch(err => {
            cleanup();
            if (externalSignal && externalSignal.aborted) throw abortError();
            if (err.name === 'AbortError') {
                throw new ApiError(`请求超时 (${timeoutMs / 1000}s)`, { retryable: true });
            }
            throw new ApiError(err.message || '网络请求失败', { retryable: true });
        });
}

/** 可中断的延时：取消导出时立即返回，不必等满整个间隔 */
function sleep(ms, signal = null) {
    if (signal && signal.aborted) return Promise.resolve();
    return new Promise(resolve => {
        let onAbort = null;
        const timer = setTimeout(() => {
            if (signal && onAbort) signal.removeEventListener('abort', onAbort);
            resolve();
        }, ms);
        if (signal) {
            onAbort = () => { clearTimeout(timer); resolve(); };
            signal.addEventListener('abort', onAbort, { once: true });
        }
    });
}

/** 指数退避 + 随机抖动，避免多个请求在同一时刻重试 */
function backoffDelay(attempt) {
    const base = Math.min(1000 * Math.pow(2, attempt - 1), 8000);
    return base + Math.floor(Math.random() * 300);
}

// ==========================================
// 3.55 Global Rate Limiter
// 并发抓取时只靠「每个循环里 sleep」无法约束全局 QPS，
// 这里用令牌桶统一排队：所有 API 请求共享一个最小间隔。
// ==========================================
const rateLimiter = (() => {
    let minInterval = 0;
    let nextAt = 0;
    return {
        setInterval(ms) {
            minInterval = Math.max(0, ms || 0);
            nextAt = 0;
        },
        /** 同步占位、异步等待：JS 单线程保证占位是原子的 */
        async acquire(signal = null) {
            if (minInterval <= 0) return;
            const now = Date.now();
            const wait = Math.max(0, nextAt - now);
            nextAt = Math.max(now, nextAt) + minInterval;
            if (wait > 0) await sleep(wait, signal);
        }
    };
})();

/**
 * 限制并发的 map：最多 limit 个 worker 同时消费 items。
 * worker 通常直接写回自己的 item，调用方随后按 items 原顺序使用，从而保证输出顺序稳定。
 * worker 内部需自行处理业务错误，只有取消等致命异常才会向上抛。
 */
async function mapWithConcurrency(items, limit, worker, signal = null) {
    if (items.length === 0) return;
    const size = Math.max(1, Math.min(limit, items.length));
    let cursor = 0;
    const runners = [];
    for (let i = 0; i < size; i++) {
        runners.push((async () => {
            while (true) {
                if (signal && signal.aborted) return;
                const index = cursor++;
                if (index >= items.length) return;
                await worker(items[index], index);
            }
        })());
    }
    // 用 allSettled 收口，避免某个 worker 抛错时其余 worker 的拒绝变成 unhandled rejection
    const outcomes = await Promise.allSettled(runners);
    const failed = outcomes.find(o => o.status === 'rejected');
    if (failed) throw failed.reason;
}

/**
 * 仅对「明确可重试」的错误做退避重试；参数错误 / 风控 / 用户取消一律立即失败。
 */
async function withRetry(fetchFn, { retries = MAX_RETRIES, signal = null } = {}) {
    let lastError;
    for (let attempt = 1; attempt <= retries; attempt++) {
        try {
            return await fetchFn(attempt);
        } catch (err) {
            lastError = err;
            const cancelled = isAbortError(err) || (signal && signal.aborted);
            if (cancelled) throw err;
            if (err.retryable !== true || attempt >= retries) throw err;
            await sleep(backoffDelay(attempt), signal);
        }
    }
    throw lastError;
}

// ==========================================
// 3.6 Wbi Key Cache (memory 5min + localStorage 6h)
// Wbi Key 全站统一且每日才更替，可跨页面/会话缓存以减少 nav 请求
// ==========================================
let cachedWbiKeys = null;
let wbiKeysCachedAt = 0;
let wbiLoginState = null;                    // null=未知, true=已登录, false=未登录
const WBI_CACHE_TTL_MS = 5 * 60 * 1000;      // 内存缓存有效期
const WBI_STORE_TTL_MS = 6 * 60 * 60 * 1000; // 本地缓存有效期（key 实际每日更替）
const WBI_STORE_KEY = 'biliCmtExporter.wbiKeys';

function readStoredWbiKeys() {
    try {
        const raw = localStorage.getItem(WBI_STORE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || !parsed.imgKey || !parsed.subKey || !parsed.at) return null;
        const expired = Date.now() - parsed.at > WBI_STORE_TTL_MS;
        // Key 为每日更替：跨天缓存必然失效，提前丢弃，避免带着旧密钥去撞 -403
        const staleDay = new Date(parsed.at).toDateString() !== new Date().toDateString();
        if (expired || staleDay) {
            localStorage.removeItem(WBI_STORE_KEY);
            return null;
        }
        return { imgKey: parsed.imgKey, subKey: parsed.subKey };
    } catch (e) {
        return null;
    }
}

function storeWbiKeys(keys) {
    try {
        localStorage.setItem(WBI_STORE_KEY, JSON.stringify({
            imgKey: keys.imgKey,
            subKey: keys.subKey,
            at: Date.now()
        }));
    } catch (e) { /* localStorage 不可用时静默降级 */ }
}

function invalidateWbiKeys() {
    cachedWbiKeys = null;
    wbiKeysCachedAt = 0;
    try {
        localStorage.removeItem(WBI_STORE_KEY);
    } catch (e) { /* 忽略 */ }
}

async function getCachedWbiKeys() {
    const now = Date.now();
    if (cachedWbiKeys && (now - wbiKeysCachedAt) < WBI_CACHE_TTL_MS) {
        return cachedWbiKeys;
    }
    const stored = readStoredWbiKeys();
    if (stored) {
        cachedWbiKeys = stored;
        wbiKeysCachedAt = now;
        log('使用本地缓存的 Wbi 签名密钥。', 'info');
        return stored;
    }
    const keys = await getWbiKeys();
    cachedWbiKeys = keys;
    wbiKeysCachedAt = now;
    storeWbiKeys(keys);
    return keys;
}

// ==========================================
// 4. API Client Integration
// ==========================================
const API_BASE = 'https://api.bilibili.com';

async function getWbiKeys() {
    return withRetry(async () => {
        const response = await fetchWithTimeout(`${API_BASE}/x/web-interface/nav`, { credentials: 'include' });
        if (!response.ok) {
            throw new ApiError(`获取 Wbi Key 失败: HTTP ${response.status}`, { status: response.status, retryable: response.status >= 500 });
        }
        const json = await response.json();
        // 未登录时 code 为 -101，但 data.wbi_img 依然会返回，可直接用于签名
        if (json.code !== 0 && json.code !== -101) {
            throw new ApiError(`获取 Wbi Key 失败: ${json.message}`, { code: json.code });
        }
        const wbiImg = json.data && json.data.wbi_img;
        if (!wbiImg || !wbiImg.img_url || !wbiImg.sub_url) {
            throw new ApiError('获取 Wbi Key 失败: 响应缺少 wbi_img 字段');
        }
        // 记录登录态：IP 属地等字段需要登录才返回，未登录时提前告知用户
        const isLogin = !!(json.data && json.data.isLogin);
        wbiLoginState = isLogin;
        if (!isLogin) {
            log('当前未登录 B 站：IP 属地等需要登录的字段将缺失。', 'warn');
        }
        const imgKey = wbiImg.img_url.split('/').pop().split('.')[0];
        const subKey = wbiImg.sub_url.split('/').pop().split('.')[0];
        if (!imgKey || !subKey) {
            throw new ApiError('获取 Wbi Key 失败: 无法从 img_url/sub_url 解析密钥');
        }
        return { imgKey, subKey };
    });
}

/**
 * 统一的 GET 请求入口：负责 Wbi 签名、超时、状态码、业务错误码与重试分类。
 * 成功时返回 data 本体（保证非 null），失败时抛出 ApiError。
 */
async function apiGet(path, params = {}, { wbi = false, signal = null, retries = MAX_RETRIES } = {}) {
    let wbiRefreshed = false;

    return withRetry(async () => {
        let url;
        if (wbi) {
            let keys;
            try {
                keys = await getCachedWbiKeys();
            } catch (e) {
                // 拿不到密钥时不要伪造签名（空 mixin_key 必然 -403），直接失败并给出可操作提示
                if (isAbortError(e)) throw e;
                throw new ApiError(`获取 Wbi 签名密钥失败：${e.message}，请刷新页面或先登录后重试`, { retryable: false });
            }
            url = signWbiUrl(API_BASE + path, params, keys.imgKey, keys.subKey);
        } else {
            url = `${API_BASE}${path}?${new URLSearchParams(params).toString()}`;
        }

        // 全局限速：并发抓取时由令牌桶统一保证最小请求间隔
        await rateLimiter.acquire(signal);
        const response = await fetchWithTimeout(url, { credentials: 'include' }, FETCH_TIMEOUT_MS, signal);

        // 412 = 风控拦截，继续重试只会加深风控分，直接失败让调用方停止
        if (response.status === 412) {
            throw new ApiError('触发风控校验 (HTTP 412)，请增大请求间隔或稍后再试', { status: 412 });
        }
        if (response.status === 429) {
            throw new ApiError('请求过于频繁 (HTTP 429)，正在退避重试', { status: 429, retryable: true });
        }
        if (!response.ok) {
            throw new ApiError(`HTTP ${response.status}`, { status: response.status, retryable: response.status >= 500 });
        }

        let json;
        try {
            json = await response.json();
        } catch (e) {
            throw new ApiError('响应不是合法 JSON（可能被风控页面拦截）', { retryable: true });
        }

        if (json.code === 0) {
            // 文档：w_rid/wts 缺失或错误时可能返回 code 0 + data.v_voucher
            if (json.data && json.data.v_voucher) {
                throw new ApiError('接口返回验证码挑战 (v_voucher)，请稍后重试或更换网络环境', { code: -352 });
            }
            if (json.data !== undefined && json.data !== null) return json.data;
            if (json.result !== undefined && json.result !== null) return json.result;
            return {};
        }

        // -403 = Wbi 签名被拒（密钥可能已更替）：刷新密钥后重试一次
        if (json.code === -403 && !wbiRefreshed) {
            wbiRefreshed = true;
            invalidateWbiKeys();
            throw new ApiError('Wbi 签名被拒 (-403)，已刷新密钥，正在重试', { code: -403, retryable: true });
        }

        // 走到这里说明 -403 已经刷新过密钥仍被拒，再重试没有意义
        throw new ApiError(describeApiError(json.code, json.message), { code: json.code });
    }, { retries, signal });
}

async function fetchCommentsPage(oid, mode, paginationStr, signal = null, type = 1) {
    const params = {
        oid: String(oid),
        type: Number(type) || 1,
        mode: mode, // 2 = 仅按时间, 3 = 仅按热度
        pagination_str: JSON.stringify({ offset: paginationStr || '' }),
        plat: 1,
        seek_rpid: '',
        web_location: '1315875'
    };
    const data = await apiGet('/x/v2/reply/wbi/main', params, { wbi: true, signal });
    if (!data.cursor) {
        throw new ApiError('响应缺少 cursor 字段（可能触发风控），已停止抓取');
    }
    return data;
}

async function fetchSubCommentsPage(oid, rootRpid, pageNum, signal = null, type = 1) {
    return apiGet('/x/v2/reply/reply', {
        oid: String(oid),
        type: Number(type) || 1,
        root: rootRpid.toString(),
        ps: 20,   // 文档：1-49，但单页最多返回 20 条
        pn: pageNum,
        web_location: '333.788'
    }, { signal });
}

async function fetchUpVideosPage(mid, pageNum, order, signal = null) {
    return apiGet('/x/space/wbi/arc/search', {
        mid: mid,
        order: order, // 'pubdate', 'click', 'stow'
        platform: 'web',
        pn: pageNum,
        ps: 30,
        tid: 0
    }, { wbi: true, signal });
}

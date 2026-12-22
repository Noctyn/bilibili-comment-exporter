// ==========================================
// 7. Parsing Inputs & Comment Target Resolution
// ==========================================
// BV 号为固定 12 位、正文使用 base58 字符集（不含 0 / I / O / l）
const BVID_PATTERN = /^BV1[1-9A-HJ-NP-Za-km-z]{9}$/;

const SUPPORTED_LOCALES = [
    'zh-Hans', 'zh-Hant', 'en', 'ja', 'th', 'ar',
    'pt', 'es', 'id', 'ms', 'ru', 'tr', 'vi'
];
const LOCALE_PREFIX_PATTERN = `(?:${SUPPORTED_LOCALES.join('|')})`;
const LOCALE_PREFIX_RE = new RegExp(`^/${LOCALE_PREFIX_PATTERN}(?=/|$)`);
const SPACE_MID_RE = new RegExp(`space\\.bilibili\\.com\\/(?:${LOCALE_PREFIX_PATTERN}\\/)?(\\d+)`, 'i');
const MANGA_URL_RE = new RegExp(`manga\\.bilibili\\.com\\/(?:${LOCALE_PREFIX_PATTERN}\\/)?detail\\/mc(\\d{1,12})`, 'i');

function stripLocalePrefix(pathname) {
    return String(pathname || '').replace(LOCALE_PREFIX_RE, '') || '/';
}

const COMMENT_TYPES = {
    1:  { name: '视频',     kind: 'video' },
    4:  { name: '活动',     kind: 'activity' },
    6:  { name: '小黑屋',   kind: 'blackroom' },
    11: { name: '图文动态', kind: 'dynamic' },
    12: { name: '专栏',     kind: 'article' },
    14: { name: '音频',     kind: 'audio' },
    17: { name: '动态',     kind: 'dynamic' },
    19: { name: '专题',     kind: 'topic' },
    22: { name: '漫画',     kind: 'manga' },
    33: { name: '课程',     kind: 'cheese' }
};

function getCommentTypeLabel(type) {
    const n = Number(type);
    if (COMMENT_TYPES[n]) return COMMENT_TYPES[n].name;
    return n > 0 ? `类型 ${n}` : '评论区';
}

function getCommentTypeKind(type) {
    const n = Number(type);
    return COMMENT_TYPES[n] ? COMMENT_TYPES[n].kind : 'other';
}

function safeAvidToBvid(oid) {
    if (oid === undefined || oid === null) return '';
    const s = String(oid).trim();
    if (!/^\d{1,16}$/.test(s)) return '';
    try {
        const n = BigInt(s);
        if (n <= 0n || n > MAX_CODE) return '';
        return avid2bvid(n);
    } catch (e) {
        return '';
    }
}

function formatTargetDisplay(type, oid, extra = {}) {
    const t = Number(type);
    const oidStr = oid !== undefined && oid !== null ? String(oid).trim() : '';
    if (t === 1) {
        const bvid = extra.bvid || safeAvidToBvid(oidStr);
        return bvid || (oidStr ? `1:${oidStr}` : '');
    }
    if (t === 12 && oidStr) return `cv${oidStr}`;
    if (t === 14 && oidStr) return `au${oidStr}`;
    if (t === 22 && oidStr) return `mc${oidStr}`;
    if (t > 0 && oidStr) return `${t}:${oidStr}`;
    return extra.bvid || '';
}

function buildTargetId(type, oid, extra = {}) {
    const t = Number(type);
    const oidStr = oid !== undefined && oid !== null ? String(oid).trim() : '';
    if (t === 1) {
        return extra.bvid || safeAvidToBvid(oidStr) || (oidStr ? `av${oidStr}` : '');
    }
    if (t === 12 && oidStr) return `cv${oidStr}`;
    if (t === 14 && oidStr) return `au${oidStr}`;
    if (t === 22 && oidStr) return `mc${oidStr}`;
    if (t === 6 && oidStr) return `ban${oidStr}`;
    if (t === 33 && oidStr) return `cheese_ep${oidStr}`;
    if (extra.dynamicId) return `dyn_${extra.dynamicId}`;
    if (t > 0 && oidStr) return `type${t}_${oidStr}`;
    return oidStr || 'unknown';
}

/**
 * 校验并规范化 BV 号。只把前缀 bv 规范成 BV——BV 号正文大小写敏感，不能整体转换。
 * 非法输入返回 null，避免把无效字符传给 bvid2avid 后静默算出错误的 avid。
 */
function normalizeBvid(raw) {
    if (typeof raw !== 'string') return null;
    const s = raw.trim();
    if (!s) return null;
    const candidate = /^bv/i.test(s) ? 'BV' + s.slice(2) : s;
    return BVID_PATTERN.test(candidate) ? candidate : null;
}

/**
 * 解析任意评论区目标输入：
 *   - 显式 type:oid（如 17:967717348014293017、11:326122895、12:53918931、type=17,967...）
 *   - 视频：BV 号、av 号、视频链接、合集/活动页 ?bvid=BV...
 *   - 动态/图文：t.bilibili.com/<id>、bilibili.com/opus/<id>、dyn<id>、17~20 位动态数字 ID
 *   - 专栏/音频：bilibili.com/read/cv<id>、cv<id>、bilibili.com/audio/au<id>、au<id>
 *   - 番剧/影视：bilibili.com/bangumi/play/ep<id>|ss<id>、ep<id>、ss<id>
 *   - 纯数字（<= MAX_CODE）：按视频 AV 号处理
 */
function parseCommentTarget(input) {
    if (typeof input !== 'string') return null;
    const raw = input.trim();
    if (!raw) return null;

    // 1) 显式 type:oid 格式（支持 : ： , 以及可选 type= / oid= 前缀）
    const explicitMatch = raw.match(/^(?:type\s*[=:]\s*)?(\d{1,3})\s*[:：,]\s*(?:oid\s*=\s*)?(\d{1,20})$/i);
    if (explicitMatch) {
        const type = parseInt(explicitMatch[1], 10);
        const oid = explicitMatch[2];
        if (!Number.isFinite(type) || type <= 0) return null;
        const bvid = type === 1 ? safeAvidToBvid(oid) : '';
        return {
            type,
            oid,
            bvid,
            targetId: buildTargetId(type, oid, { bvid }),
            kind: getCommentTypeKind(type),
            needsResolve: false
        };
    }

    // 2) 视频链接（/video/BV...、/list/...?bvid=BV... 或 ?oid=av...）及 /video/av...
    const bvUrlMatch = raw.match(/video\/(bv[0-9a-z]{10})/i) || raw.match(/[?&]bvid=(bv[0-9a-z]{10})/i);
    if (bvUrlMatch) {
        const bvid = normalizeBvid(bvUrlMatch[1]);
        if (!bvid) return null;
        return {
            type: 1,
            oid: bvid2avid(bvid).toString(),
            bvid,
            targetId: bvid,
            kind: 'video',
            needsResolve: false
        };
    }
    const avUrlMatch = raw.match(/video\/av(\d{1,16})/i)
        || raw.match(/\/list\/[^?#]*[?&]oid=(\d{1,16})/i);
    if (avUrlMatch) {
        const bvid = safeAvidToBvid(avUrlMatch[1]);
        if (!bvid) return null;
        return {
            type: 1,
            oid: avUrlMatch[1],
            bvid,
            targetId: bvid,
            kind: 'video',
            needsResolve: false
        };
    }

    // 3) 直接输入 BV 号
    const directBvid = normalizeBvid(raw);
    if (directBvid) {
        return {
            type: 1,
            oid: bvid2avid(directBvid).toString(),
            bvid: directBvid,
            targetId: directBvid,
            kind: 'video',
            needsResolve: false
        };
    }

    // 4) 直接输入 AV 号
    const avRaw = raw.match(/^av(\d{1,16})$/i);
    if (avRaw) {
        const bvid = safeAvidToBvid(avRaw[1]);
        if (!bvid) return null;
        return {
            type: 1,
            oid: avRaw[1],
            bvid,
            targetId: bvid,
            kind: 'video',
            needsResolve: false
        };
    }

    // 5) 专栏：/read/cv<id>、/read/mobile/<id> 或 cv<id>
    const cvMatch = raw.match(/read\/mobile\/(\d{1,16})/i) || raw.match(/read\/cv(\d{1,16})/i) || raw.match(/^cv(\d{1,16})$/i);
    if (cvMatch) {
        const oid = cvMatch[1];
        return {
            type: 12,
            oid,
            bvid: '',
            targetId: `cv${oid}`,
            kind: 'article',
            needsResolve: false
        };
    }

    // 6) 音频：/audio/au<id> 或 au<id>
    const auMatch = raw.match(/(?:audio\/|^)au(\d{1,16})/i);
    if (auMatch) {
        const oid = auMatch[1];
        return {
            type: 14,
            oid,
            bvid: '',
            targetId: `au${oid}`,
            kind: 'audio',
            needsResolve: false
        };
    }

    // 7) 动态 / Opus 图文：t.bilibili.com/<id>、bilibili.com/opus/<id> 或 dyn<id>
    const dynMatch = raw.match(/t\.bilibili\.com\/(?:h5\/dynamic\/detail\/)?(\d{10,20})/i)
        || raw.match(/bilibili\.com\/opus\/(\d{10,20})/i)
        || raw.match(/^dyn(\d{10,20})$/i);
    if (dynMatch) {
        const dynamicId = dynMatch[1];
        return {
            type: null,
            oid: null,
            bvid: '',
            dynamicId,
            targetId: `dyn_${dynamicId}`,
            kind: 'dynamic',
            needsResolve: true
        };
    }

    // 7.5) 课程：/cheese/play/ep<id> | ss<id>（需在通用 ep/ss 番剧匹配前判定）
    const cheeseEpMatch = raw.match(/cheese\/play\/ep(\d{1,12})/i);
    if (cheeseEpMatch) {
        const oid = cheeseEpMatch[1];
        return {
            type: 33,
            oid,
            bvid: '',
            cheeseEpId: oid,
            targetId: `cheese_ep${oid}`,
            kind: 'cheese',
            needsResolve: false
        };
    }
    const cheeseSsMatch = raw.match(/cheese\/play\/ss(\d{1,12})/i);
    if (cheeseSsMatch) {
        const cheeseSeasonId = cheeseSsMatch[1];
        return {
            type: 33,
            oid: null,
            bvid: '',
            cheeseSeasonId,
            targetId: `cheese_ss${cheeseSeasonId}`,
            kind: 'cheese',
            needsResolve: true
        };
    }

    // 7.6) 漫画：manga.bilibili.com/(<locale>/)?detail/mc<id> 或 mc<id>
    const mangaMatch = raw.match(MANGA_URL_RE) || raw.match(/^mc(\d{1,12})$/i);
    if (mangaMatch) {
        const oid = mangaMatch[1];
        return {
            type: 22,
            oid,
            bvid: '',
            targetId: `mc${oid}`,
            kind: 'manga',
            needsResolve: false
        };
    }

    // 7.7) 小黑屋：/blackroom/ban/<id>
    const blackroomMatch = raw.match(/blackroom\/ban\/(\d{1,12})/i);
    if (blackroomMatch) {
        const oid = blackroomMatch[1];
        return {
            type: 6,
            oid,
            bvid: '',
            targetId: `ban${oid}`,
            kind: 'blackroom',
            needsResolve: false
        };
    }

    // 8) 番剧 / 影视：/bangumi/play/ep<id> | ss<id> 或 ep<id> | ss<id>
    const epMatch = raw.match(/(?:bangumi\/play\/|^)ep(\d{1,12})/i);
    if (epMatch) {
        const epId = epMatch[1];
        return {
            type: 1,
            oid: null,
            bvid: '',
            epId,
            targetId: `ep${epId}`,
            kind: 'bangumi',
            needsResolve: true
        };
    }
    const ssMatch = raw.match(/(?:bangumi\/play\/|^)ss(\d{1,12})/i);
    if (ssMatch) {
        const seasonId = ssMatch[1];
        return {
            type: 1,
            oid: null,
            bvid: '',
            seasonId,
            targetId: `ss${seasonId}`,
            kind: 'bangumi',
            needsResolve: true
        };
    }

    // 9) 纯数字：优先按合法 AV 号处理；超长 17~20 位数字按动态 ID 处理
    if (/^\d{1,20}$/.test(raw)) {
        const bvid = safeAvidToBvid(raw);
        if (bvid) {
            return {
                type: 1,
                oid: raw,
                bvid,
                targetId: bvid,
                kind: 'video',
                needsResolve: false
            };
        }
        if (raw.length >= 17) {
            return {
                type: null,
                oid: null,
                bvid: '',
                dynamicId: raw,
                targetId: `dyn_${raw}`,
                kind: 'dynamic',
                needsResolve: true
            };
        }
    }

    return null;
}

function parseOidInput(input) {
    const res = parseCommentTarget(input);
    if (res && res.type === 1 && res.oid && res.bvid) {
        return { oid: res.oid, bvid: res.bvid };
    }
    return null;
}

/**
 * 解析需要额外元信息的目标（动态 / Opus / 番剧分集），拿到真实评论区 type 与 oid。
 */
async function resolveCommentTarget(parsed, { signal = null } = {}) {
    if (!parsed || !parsed.needsResolve) return parsed;

    if (parsed.dynamicId) {
        // 优先复用当前页面的 __INITIAL_STATE__.detail（免去一次额外请求）
        const stateDetail = (typeof window !== 'undefined' && window.__INITIAL_STATE__)
            ? window.__INITIAL_STATE__.detail
            : null;
        const localBasic = stateDetail && stateDetail.id_str === parsed.dynamicId
            ? (stateDetail.basic || (stateDetail.item && stateDetail.item.basic))
            : null;

        let basic = localBasic;
        let dynTitle = (localBasic && localBasic.title) || '';

        if (!basic || !basic.comment_type || !basic.comment_id_str) {
            const data = await apiGet('/x/polymer/web-dynamic/v1/detail', {
                id: parsed.dynamicId,
                features: 'itemOpusStyle'
            }, { signal });
            const item = data && data.item;
            basic = item && item.basic;
            const major = item && item.modules && item.modules.module_dynamic && item.modules.module_dynamic.major;
            dynTitle = (basic && basic.title)
                || (major && major.opus && major.opus.title)
                || (major && major.archive && major.archive.title)
                || (major && major.article && major.article.title)
                || '';
        }

        const type = basic ? Number(basic.comment_type) : 0;
        const oid = basic && basic.comment_id_str !== undefined && basic.comment_id_str !== null
            ? String(basic.comment_id_str).trim()
            : '';

        if (!type || !/^\d+$/.test(oid)) {
            throw new ApiError('无法从动态详情解析评论区参数，该动态可能不存在或不支持评论');
        }

        const bvid = type === 1 ? safeAvidToBvid(oid) : '';
        return {
            ...parsed,
            type,
            oid,
            bvid,
            targetId: buildTargetId(type, oid, { bvid, dynamicId: parsed.dynamicId }),
            kind: getCommentTypeKind(type),
            title: dynTitle,
            needsResolve: false
        };
    }

    if (parsed.cheeseSeasonId) {
        const data = await apiGet('/pugv/view/web/season', { season_id: parsed.cheeseSeasonId }, { signal });
        const episodes = Array.isArray(data && data.episodes) ? data.episodes : [];
        const firstEp = episodes[0];
        if (!firstEp || !firstEp.id) {
            throw new ApiError('未能找到对应课程分集的评论区信息');
        }
        const oid = String(firstEp.id);
        const title = (data && data.title) || firstEp.title || '';
        return {
            ...parsed,
            type: 33,
            oid,
            bvid: '',
            targetId: `cheese_ep${oid}`,
            kind: 'cheese',
            title,
            needsResolve: false
        };
    }

    if (parsed.epId || parsed.seasonId) {
        const params = parsed.epId ? { ep_id: parsed.epId } : { season_id: parsed.seasonId };
        const data = await apiGet('/pgc/view/web/season', params, { signal });
        const episodes = [];
        if (Array.isArray(data.episodes)) episodes.push(...data.episodes);
        if (Array.isArray(data.section)) {
            for (const sec of data.section) {
                if (sec && Array.isArray(sec.episodes)) episodes.push(...sec.episodes);
            }
        }
        const matchedEp = parsed.epId
            ? episodes.find(ep => String(ep && ep.id) === String(parsed.epId))
            : episodes[0];

        if (!matchedEp || !matchedEp.aid) {
            throw new ApiError('未能找到对应番剧分集的评论区信息');
        }

        const oid = String(matchedEp.aid);
        const bvid = matchedEp.bvid || safeAvidToBvid(oid);
        const title = matchedEp.share_copy || matchedEp.long_title || matchedEp.title || data.title || '';
        return {
            ...parsed,
            type: 1,
            oid,
            bvid,
            targetId: bvid || `ep${matchedEp.id}`,
            kind: 'bangumi',
            title,
            needsResolve: false
        };
    }

    return parsed;
}

function parseMidInput(input) {
    input = input.trim();
    if (!input) return null;

    // Check space URL (supports optional i18n locale prefix, e.g. /zh-Hans/12345)
    const match = input.match(SPACE_MID_RE);
    if (match) {
        return match[1];
    }

    // Check raw number
    if (/^\d+$/.test(input)) {
        return input;
    }

    return null;
}

/** 统一把表单里的数字输入收敛到安全范围，避免负延时 / 超大页数直接打到接口 */
function clampInt(value, min, max, fallback) {
    const n = parseInt(value, 10);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
}

function readBiliCommentsTarget(bc) {
    if (!bc) return null;

    const propType = (bc.type !== undefined && bc.type !== null) ? Number(bc.type) : 0;
    const propOid = (bc.oid !== undefined && bc.oid !== null) ? String(bc.oid).trim() : '';
    if (propType > 0 && /^\d+$/.test(propOid)) {
        return { type: propType, oid: propOid };
    }

    const rawParams = (typeof bc.getAttribute === 'function'
        ? (bc.getAttribute('data-params') || bc.getAttribute('params'))
        : '')
        || (typeof bc.params === 'string' ? bc.params : '');
    if (rawParams) {
        const m = String(rawParams).match(/^\s*(\d+)\s*,\s*(\d+)\s*$/);
        if (m && Number(m[1]) > 0) {
            return { type: Number(m[1]), oid: m[2] };
        }
    }

    const sr = bc.shadowRoot;
    const thread = sr && typeof sr.querySelector === 'function'
        ? sr.querySelector('bili-comment-thread-renderer')
        : null;
    const data = thread && thread.data;
    if (data) {
        const tType = Number(data.type);
        const tOid = (data.oid_str !== undefined && data.oid_str !== null)
            ? String(data.oid_str).trim()
            : ((data.oid !== undefined && data.oid !== null) ? String(data.oid).trim() : '');
        if (tType > 0 && /^\d+$/.test(tOid)) {
            return { type: tType, oid: tOid };
        }
    }

    return null;
}

/**
 * 从浏览器 Performance Resource Timing 中提取页面发过的 /x/v2/reply* 请求参数（最新在前）。
 * 零侵入：不劫持 fetch/XHR/bbComment，在 Vue 3 评论区与旧版 bb-comment 活动页上可直接还原 type & oid。
 */
function readPerformanceReplyTargets() {
    if (typeof performance === 'undefined' || typeof performance.getEntriesByType !== 'function') {
        return [];
    }
    const entries = performance.getEntriesByType('resource') || [];
    const seen = new Set();
    const results = [];
    for (let i = entries.length - 1; i >= 0; i--) {
        const name = entries[i] && entries[i].name;
        if (typeof name !== 'string' || !name.includes('/x/v2/reply')) continue;
        try {
            const u = new URL(name);
            const type = Number(u.searchParams.get('type'));
            const oid = String(u.searchParams.get('oid') || '').trim();
            if (type > 0 && /^\d+$/.test(oid)) {
                const key = `${type}:${oid}`;
                if (!seen.has(key)) {
                    seen.add(key);
                    results.push({ type, oid });
                }
            }
        } catch (e) { /* 忽略非法 URL */ }
    }
    return results;
}

/**
 * 尝试从旧版 .bb-comment / Vue 3 .reply-navigation 宿主或其祖先动态卡片推断评论区目标。
 */
function readLegacyCommentTarget(hostEl, { allowPerfFallback = true } = {}) {
    // 1) 若嵌在动态卡片中，优先尝试读取 Vue 实例上的 basic.comment_type / comment_id_str
    let node = hostEl;
    let depth = 0;
    while (node && depth++ < 10) {
        const vm = node.__vue__;
        const basic = vm && (
            (vm.data && vm.data.basic)
            || (vm.item && vm.item.basic)
            || (vm.card && vm.card.basic)
        );
        if (basic && Number(basic.comment_type) > 0 && /^\d+$/.test(String(basic.comment_id_str || '').trim())) {
            return { type: Number(basic.comment_type), oid: String(basic.comment_id_str).trim() };
        }
        const v3 = node.__vueParentComponent;
        const v3Props = v3 && v3.props;
        if (v3Props && Number(v3Props.type) > 0 && /^\d+$/.test(String(v3Props.oid || '').trim())) {
            return { type: Number(v3Props.type), oid: String(v3Props.oid).trim() };
        }
        node = node.parentNode;
    }

    // 2) 若当前页面 URL/单 <bili-comments> 已解析出明确的 type + oid（如小黑屋、专栏等），直接复用
    const ctx = getPageContext({ allowPerfFallback });
    if (ctx.type > 0 && /^\d+$/.test(String(ctx.oid || ''))) {
        return { type: ctx.type, oid: String(ctx.oid) };
    }

    // 3) 兜底：从浏览器资源加载记录中读取最近一次 /x/v2/reply* 请求的 type & oid
    if (allowPerfFallback) {
        const perfTargets = readPerformanceReplyTargets();
        if (perfTargets.length > 0) {
            return perfTargets[0];
        }
    }

    return null;
}

function getPageContext({ allowPerfFallback = true } = {}) {
    const url = window.location.href || '';
    let bvid = '';
    let avid = '';
    let mid = '';
    let type = 0;
    let oid = '';
    let display = '';
    let kind = '';
    let dynamicId = '';
    let epId = '';
    let seasonId = '';
    let title = '';

    const bvMatch = url.match(/video\/(bv[0-9a-z]{10})/i) || url.match(/[?&]bvid=(bv[0-9a-z]{10})/i);
    const avMatch = url.match(/video\/av(\d{1,16})/i) || url.match(/\/list\/[^?#]*[?&]oid=(\d{1,16})/i);
    const spaceMatch = url.match(SPACE_MID_RE);
    const opusMatch = url.match(/bilibili\.com\/(?:[a-zA-Z-]+\/)?opus\/(\d{10,20})/i);
    const tDynMatch = url.match(/t\.bilibili\.com\/(?:h5\/dynamic\/detail\/)?(\d{10,20})/i);
    const cvMatch = url.match(/read\/mobile\/(\d{1,16})/i) || url.match(/read\/cv(\d{1,16})/i);
    const auMatch = url.match(/audio\/au(\d{1,16})/i);
    const cheeseEpMatch = url.match(/cheese\/play\/ep(\d{1,12})/i);
    const cheeseSsMatch = url.match(/cheese\/play\/ss(\d{1,12})/i);
    const mangaMatch = url.match(MANGA_URL_RE);
    const blackroomMatch = url.match(/blackroom\/ban\/(\d{1,12})/i);
    const epMatch = url.match(/bangumi\/play\/ep(\d{1,12})/i);
    const ssMatch = url.match(/bangumi\/play\/ss(\d{1,12})/i);

    if (spaceMatch) {
        mid = spaceMatch[1];
    }

    if (bvMatch) {
        bvid = normalizeBvid(bvMatch[1]) || '';
        if (bvid) {
            avid = bvid2avid(bvid).toString();
            oid = avid;
            type = 1;
            display = bvid;
            kind = 'video';
        }
    } else if (avMatch) {
        avid = avMatch[1];
        bvid = safeAvidToBvid(avid);
        oid = avid;
        type = 1;
        display = bvid || `1:${avid}`;
        kind = 'video';
    } else if (opusMatch || tDynMatch) {
        dynamicId = (opusMatch || tDynMatch)[1];
        kind = 'dynamic';
        const stateDetail = window.__INITIAL_STATE__ && window.__INITIAL_STATE__.detail;
        const basic = stateDetail && (stateDetail.basic || (stateDetail.item && stateDetail.item.basic));
        if (basic && basic.comment_type && basic.comment_id_str) {
            type = Number(basic.comment_type);
            oid = String(basic.comment_id_str).trim();
            bvid = type === 1 ? safeAvidToBvid(oid) : '';
            if (bvid) avid = oid;
            display = formatTargetDisplay(type, oid, { bvid });
            kind = getCommentTypeKind(type);
            title = basic.title || '';
        } else {
            const bcs = (typeof document !== 'undefined' && typeof document.querySelectorAll === 'function')
                ? document.querySelectorAll('bili-comments')
                : [];
            const bcTarget = (bcs && bcs.length === 1) ? readBiliCommentsTarget(bcs[0]) : null;
            if (bcTarget) {
                type = bcTarget.type;
                oid = bcTarget.oid;
                bvid = type === 1 ? safeAvidToBvid(oid) : '';
                if (bvid) avid = oid;
                display = formatTargetDisplay(type, oid, { bvid });
                kind = getCommentTypeKind(type);
            } else {
                display = url.split('?')[0].split('#')[0];
            }
        }
    } else if (cvMatch) {
        type = 12;
        oid = cvMatch[1];
        display = `cv${oid}`;
        kind = 'article';
    } else if (auMatch) {
        type = 14;
        oid = auMatch[1];
        display = `au${oid}`;
        kind = 'audio';
    } else if (cheeseEpMatch || cheeseSsMatch) {
        type = 33;
        kind = 'cheese';
        const bcs = (typeof document !== 'undefined' && typeof document.querySelectorAll === 'function')
            ? document.querySelectorAll('bili-comments')
            : [];
        const bcTarget = (bcs && bcs.length === 1) ? readBiliCommentsTarget(bcs[0]) : null;
        if (bcTarget && bcTarget.type === 33) {
            oid = bcTarget.oid;
            display = `33:${oid}`;
        } else if (cheeseEpMatch) {
            oid = cheeseEpMatch[1];
            display = `33:${oid}`;
        } else if (cheeseSsMatch) {
            display = `https://www.bilibili.com/cheese/play/ss${cheeseSsMatch[1]}`;
        }
    } else if (mangaMatch) {
        type = 22;
        oid = mangaMatch[1];
        display = `mc${oid}`;
        kind = 'manga';
    } else if (blackroomMatch) {
        type = 6;
        oid = blackroomMatch[1];
        display = `6:${oid}`;
        kind = 'blackroom';
    } else if (epMatch || ssMatch) {
        kind = 'bangumi';
        if (epMatch) epId = epMatch[1];
        if (ssMatch) seasonId = ssMatch[1];

        const stateEp = window.__INITIAL_STATE__ && window.__INITIAL_STATE__.epInfo;
        const bcs = (typeof document !== 'undefined' && typeof document.querySelectorAll === 'function')
            ? document.querySelectorAll('bili-comments')
            : [];
        const bcTarget = (bcs && bcs.length === 1) ? readBiliCommentsTarget(bcs[0]) : null;

        if (bcTarget && bcTarget.type === 1) {
            type = 1;
            oid = bcTarget.oid;
            avid = oid;
            bvid = safeAvidToBvid(oid);
            display = bvid || `1:${oid}`;
        } else if (stateEp && stateEp.aid) {
            type = 1;
            oid = String(stateEp.aid);
            avid = oid;
            bvid = stateEp.bvid || safeAvidToBvid(oid);
            display = bvid || `1:${oid}`;
        } else {
            type = 1;
            display = epId ? `ep${epId}` : `ss${seasonId}`;
        }
    }

    // Fallbacks from global variables (video pages where URL might be canonicalized differently)
    if (!display && !bvid && window.bvid) {
        bvid = normalizeBvid(String(window.bvid)) || '';
        if (bvid) {
            type = 1;
            oid = bvid2avid(bvid).toString();
            avid = oid;
            display = bvid;
            kind = 'video';
        }
    }
    if (!display && !avid && window.aid) {
        avid = String(window.aid);
        bvid = safeAvidToBvid(avid);
        type = 1;
        oid = avid;
        display = bvid || `1:${avid}`;
        kind = 'video';
    }

    // Generic fallback: 任意单评论区页面直接从页面唯一的 <bili-comments> 读取 type 与 oid
    if (!display && typeof document !== 'undefined' && typeof document.querySelectorAll === 'function') {
        const bcs = document.querySelectorAll('bili-comments');
        if (bcs && bcs.length === 1) {
            const bcTarget = readBiliCommentsTarget(bcs[0]);
            if (bcTarget) {
                type = bcTarget.type;
                oid = bcTarget.oid;
                bvid = type === 1 ? safeAvidToBvid(oid) : '';
                if (bvid) avid = oid;
                display = formatTargetDisplay(type, oid, { bvid });
                kind = getCommentTypeKind(type);
            }
        }
    }

    // Generic fallback #2: 单评论区的 Vue 3 / 旧版 bb-comment 页面（如活动页），从资源加载记录读取 type & oid
    if (allowPerfFallback && !display && typeof document !== 'undefined' && typeof document.querySelectorAll === 'function') {
        const legacyContainers = document.querySelectorAll('.reply-navigation, .bb-comment');
        if (legacyContainers && legacyContainers.length === 1) {
            const perfTargets = readPerformanceReplyTargets();
            if (perfTargets.length > 0) {
                const t = perfTargets[0];
                type = t.type;
                oid = t.oid;
                bvid = type === 1 ? safeAvidToBvid(oid) : '';
                if (bvid) avid = oid;
                display = formatTargetDisplay(type, oid, { bvid });
                kind = getCommentTypeKind(type);
            }
        }
    }

    return { bvid, avid, mid, type, oid, display, kind, dynamicId, epId, seasonId, title };
}

function getCleanedDocumentTitle() {
    return (document.title || '')
        .replace(/[-_]\s*哔哩哔哩.*$/i, '')
        .replace(/_bilibili.*$/i, '')
        .trim();
}

function trimTitle(str, maxLen = 40) {
    const clean = String(str || '').replace(/\s+/g, ' ').trim();
    if (!clean) return '';
    return clean.length > maxLen ? clean.slice(0, maxLen) : clean;
}

function isSamePageTarget(target, ctx) {
    if (!target || !ctx) return false;
    if (target.oid && ctx.oid && String(target.oid) === String(ctx.oid)) {
        if (!target.type || !ctx.type || Number(target.type) === Number(ctx.type)) return true;
    }
    if (target.dynamicId && ctx.dynamicId && target.dynamicId === ctx.dynamicId) return true;
    if (target.epId && ctx.epId && target.epId === ctx.epId) return true;
    if (target.seasonId && ctx.seasonId && target.seasonId === ctx.seasonId) return true;
    return false;
}

function getTargetTitle(target = {}, sourceEl = null) {
    if (target && target.title) {
        const t = trimTitle(target.title);
        if (t) return t;
    }

    // 1) 若来自动态流卡片内部的 <bili-comments>，直接从卡片提取 UP 主与正文摘要
    const dynCard = sourceEl && typeof sourceEl.closest === 'function'
        ? sourceEl.closest('.bili-dyn-item')
        : null;
    if (dynCard && typeof dynCard.querySelector === 'function') {
        const authorEl = dynCard.querySelector('.bili-dyn-title__text');
        const contentEl = dynCard.querySelector('.opus-module-title__text, .bili-rich-text__content, .bili-dyn-card-video__title');
        const author = authorEl ? trimTitle(authorEl.innerText || authorEl.textContent, 14) : '';
        const snippet = contentEl ? trimTitle(contentEl.innerText || contentEl.textContent, 24) : '';
        const combined = [author, snippet].filter(Boolean).join('_');
        if (combined) return trimTitle(combined);
    }

    // 2) 若导出目标与当前页面一致，则从页面标题节点 / document.title 提取
    const ctx = getPageContext();
    const matchesCurrentPage = !target || (!target.oid && !target.dynamicId && !target.epId && !target.seasonId) || isSamePageTarget(target, ctx);
    if (matchesCurrentPage) {
        if (ctx.title) {
            const t = trimTitle(ctx.title);
            if (t) return t;
        }
        const selectors = [
            '.video-title',
            '.video-toobar_title',
            '.tit',
            '.video-title-item',
            '.opus-module-title__text',
            '.bili-opus-view__title',
            '.title-container .title',
            '.manga-title',
            '.season-info-title',
            'h1'
        ];
        for (const sel of selectors) {
            const el = document.querySelector(sel);
            const text = el ? (el.innerText || el.textContent || '') : '';
            const t = trimTitle(text);
            if (t) return t;
        }
        const docTitle = trimTitle(getCleanedDocumentTitle());
        if (docTitle) return docTitle;
    }

    const label = getCommentTypeLabel(target && target.type);
    return `B站${label}`;
}

function getVideoTitle() {
    return getTargetTitle({ type: 1 });
}

function getUpName() {
    const hName = document.querySelector('#h-name');
    if (hName) return hName.innerText.trim();

    const upName = document.querySelector('.up-name') || document.querySelector('.up-info-v2 .username') || document.querySelector('.up-card .name');
    if (upName) return upName.innerText.trim();

    return '';
}

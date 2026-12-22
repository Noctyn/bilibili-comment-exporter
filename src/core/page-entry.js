const VIDEO_ENTRY_HOSTS = [
    '.video-toolbar-container-main .video-toolbar-left-main',
    '.video-toolbar-container .video-toolbar-left-main',
    '.video-toolbar-left-main',
    '.video-toolbar-left',
    '.video-toolbar'
];

const BANGUMI_ENTRY_HOSTS = [
    '.toolbar .toolbar-left',
    '.toolbar-left'
];

const SIDE_TOOLBAR_ENTRY_HOSTS = [
    '.side-toolbar__box'
];

const SPACE_ENTRY_HOSTS = [
    { selector: '.interactions', variant: 'overlay' },
    { selector: '.h-action', variant: 'legacy' },
    { selector: '.upinfo-btn-panel', variant: 'legacy' }
];

// ---------- Toast 通知 ----------

function getAllCommentEntryButtons() {
    const list = [];
    if (typeof document.querySelectorAll === 'function') {
        const lightBtns = document.querySelectorAll('[data-bce-comment-entry="1"]');
        for (const el of lightBtns) list.push(el);
        const bcs = document.querySelectorAll('bili-comments');
        for (const bc of bcs) {
            const hdr = bc && bc.shadowRoot && bc.shadowRoot.querySelector('bili-comments-header-renderer');
            const sr = hdr && hdr.shadowRoot;
            if (!sr) continue;
            const navbar = sr.querySelector('#navbar');
            if (navbar && navbar.children) {
                for (const child of navbar.children) {
                    if (child && typeof child.getAttribute === 'function' && child.getAttribute('data-bce-comment-entry') === '1') {
                        list.push(child);
                    }
                }
            }
        }
    }
    return list;
}

function setEntryExporting(active) {
    const isOn = !!active;
    const btn = document.getElementById(ENTRY_BTN_ID);
    if (btn) {
        btn.classList.toggle('is-exporting', isOn);
        const activeLabel = (typeof btn.getAttribute === 'function' && btn.getAttribute('data-bce-active-label')) || '导出中…';
        const idleLabel = (typeof btn.getAttribute === 'function' && btn.getAttribute('data-bce-label')) || '导出评论';
        const label = btn.querySelector('span');
        if (label) label.textContent = isOn ? activeLabel : idleLabel;
    }
    const text = isOn ? '导出中…' : '导出评论';
    for (const cbtn of getAllCommentEntryButtons()) {
        cbtn.classList.toggle('is-exporting', isOn);
        const span = cbtn.querySelector && cbtn.querySelector('span');
        if (span) span.textContent = text;
    }
}

// ---------- 入口按钮注入 ----------
function buildVideoEntry() {
    const wrap = document.createElement('div');
    wrap.className = 'toolbar-left-item-wrap';
    wrap.setAttribute('data-bce', 'wrap');
    const btn = document.createElement('div');
    btn.id = ENTRY_BTN_ID;
    btn.className = 'bili-cmt-entry';
    btn.setAttribute('role', 'button');
    btn.setAttribute('tabindex', '0');
    btn.setAttribute('data-bce-label', '导出评论');
    btn.setAttribute('data-bce-active-label', '导出中…');
    btn.setAttribute('aria-label', '导出当前视频评论区');
    btn.title = '导出当前视频评论区';
    btn.innerHTML = ENTRY_ICON_SVG + '<span>导出评论</span>';
    btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        togglePanel(true);
    });
    btn.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            togglePanel(true);
        }
    });
    wrap.appendChild(btn);
    return wrap;
}

function buildBangumiEntry() {
    const btn = document.createElement('span');
    btn.id = ENTRY_BTN_ID;
    btn.className = 'bili-cmt-entry-bangumi';
    btn.setAttribute('role', 'button');
    btn.setAttribute('tabindex', '0');
    btn.setAttribute('data-bce-label', '导出评论');
    btn.setAttribute('data-bce-active-label', '导出中…');
    btn.setAttribute('aria-label', '导出当前番剧评论区');
    btn.title = '导出当前番剧评论区';
    btn.innerHTML = ENTRY_ICON_SVG + '<span>导出评论</span>';
    const open = (e) => {
        e.preventDefault();
        e.stopPropagation();
        togglePanel(true);
        if (!isExporting) switchTab('video');
    };
    btn.addEventListener('click', open);
    btn.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') open(e);
    });
    return btn;
}

function buildSideToolbarEntry() {
    const btn = document.createElement('div');
    btn.id = ENTRY_BTN_ID;
    btn.className = 'side-toolbar__action bili-cmt-entry-side';
    btn.setAttribute('role', 'button');
    btn.setAttribute('tabindex', '0');
    btn.setAttribute('data-bce-label', '导出');
    btn.setAttribute('data-bce-active-label', '导出中');
    btn.setAttribute('aria-label', '导出当前页面评论区');
    btn.title = '导出当前页面评论区';
    btn.innerHTML = SIDE_ENTRY_ICON_SVG + '<div class="side-toolbar__action__text"><span>导出</span></div>';
    const open = (e) => {
        e.preventDefault();
        e.stopPropagation();
        openPanelForTarget(getPageContext());
    };
    btn.addEventListener('click', open);
    btn.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') open(e);
    });
    return btn;
}

function buildSpaceEntry(variant) {
    const btn = document.createElement('div');
    btn.id = ENTRY_BTN_ID;
    btn.className = 'bili-cmt-entry-space' + (variant === 'legacy' ? ' bili-cmt-entry-space-legacy' : '');
    btn.setAttribute('role', 'button');
    btn.setAttribute('tabindex', '0');
    btn.setAttribute('data-bce-label', '导出评论');
    btn.setAttribute('data-bce-active-label', '导出中…');
    btn.setAttribute('aria-label', '批量导出该 UP 主视频评论区');
    btn.title = '批量导出该 UP 主视频评论区';
    btn.innerHTML = ENTRY_ICON_SVG + '<span>导出评论</span>';
    btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        togglePanel(true);
    });
    return btn;
}

// ---------- 入口注入（不能打断 B 站 Vue 的渲染与 SSR 水合） ----------
// B 站视频页是 Vue 2 SSR：初始 HTML 里就已经有 #app[data-server-rendered="true"]
// 以及带 4 个子项的 .video-toolbar-left-main，而主包 video.*.js 要等播放器初始化
// 或 2.5s 兜底定时器后才动态加载并执行 $mount('#app')，常常晚于 window.load。
// 若在 Vue 2 完成水合前就往工具栏里 appendChild，VideoToolbar 会因多出子节点而
// hydration bailout 并移除旧的 #arc_toolbar_report，导致父级 .left-container
// 遍历子节点时 nextSibling 断链、整棵 #app 回退重建，触发 MainHeaderV3 挂载两次、
// BiliHeader(Vue 3) 重复 mount 同一个 #biliMainHeader 抛错崩溃 —— 表现就是顶栏 64px 空白。
// 所以三条规矩：① 确认 SSR 水合完成后才开始观察宿主；② 等宿主稳定再插；③ 路由切换前摘掉。
const ENTRY_STABLE_MS = 800;      // 宿主容器连续安静这么久，才认为这一轮渲染结束
const ENTRY_MAX_WAIT_MS = 4000;   // 兜底：等太久就不再看安静与否，避免活跃页面永远注入不了
const ENTRY_WATCHDOG_FAST_MS = 400;    // 看门狗：刚进页面时高频补枪
const ENTRY_WATCHDOG_SLOW_MS = 2000;   // 长时间没找到就降频，别一直空转
const ENTRY_WATCHDOG_FAST_MAX = 30000; // 高频阶段最多持续这么久

let pageLoadStamp = -1;           // -1 尚未 load；0 脚本运行时已 load；>0 load 时间戳
let hostSeenAt = 0;               // 首次发现宿主容器的时间
let hostQuietAt = 0;              // 宿主容器最后一次变动的时间
let observedHost = null;
let hostObserver = null;
let injectTimer = null;
let watchdogTimer = null;
let watchdogFast = true;
let watchdogDeadline = 0;         // 高频阶段截止点，0 表示当前没在找入口

if (document.readyState === 'complete') {
    pageLoadStamp = 0;
} else {
    const markPageReady = () => {
        if (pageLoadStamp < 0) pageLoadStamp = Date.now();
    };
    window.addEventListener('load', markPageReady, { once: true });
    // 部分页面（如 manga.bilibili.com）因慢速子资源长期停留在 readyState="interactive"，
    // 兜底放行但依然受 isHostHydrating() 硬门禁保护，不会打断 Vue SSR 水合。
    const loadFallbackTimer = setTimeout(markPageReady, 3000);
    if (loadFallbackTimer && typeof loadFallbackTimer.unref === 'function') {
        loadFallbackTimer.unref();
    }
}

function isDynamicDetailRoute() {
    const pathname = stripLocalePrefix(window.location.pathname || '');
    const hostname = window.location.hostname || '';
    return /^\/opus\//.test(pathname)
        || (/^t\.bilibili\.com$/.test(hostname) && /^\/(?:h5\/dynamic\/detail\/)?\d+/.test(pathname));
}

function findEntryHost() {
    const pathname = stripLocalePrefix(window.location.pathname || '');
    const hostname = window.location.hostname || '';
    if (/^\/(?:video|list|medialist\/play)\//.test(pathname)) {
        for (const sel of VIDEO_ENTRY_HOSTS) {
            const host = document.querySelector(sel);
            if (host) return { host: host, build: buildVideoEntry };
        }
    }
    if (/^\/bangumi\/play\//.test(pathname)) {
        for (const sel of BANGUMI_ENTRY_HOSTS) {
            const host = document.querySelector(sel);
            if (host) return { host: host, build: buildBangumiEntry };
        }
    }
    if (isDynamicDetailRoute()) {
        for (const sel of SIDE_TOOLBAR_ENTRY_HOSTS) {
            const host = document.querySelector(sel);
            if (host) return { host: host, build: buildSideToolbarEntry };
        }
    }
    if (/space\.bilibili\.com$/.test(hostname)) {
        for (const item of SPACE_ENTRY_HOSTS) {
            const host = document.querySelector(item.selector);
            if (host) return { host: host, build: () => buildSpaceEntry(item.variant) };
        }
    }
    return null;
}

function observeEntryHost(host) {
    if (hostObserver) hostObserver.disconnect();
    observedHost = host;
    hostSeenAt = Date.now();
    hostQuietAt = Date.now();
    hostObserver = new MutationObserver(() => {
        hostQuietAt = Date.now();
        // 按钮被 Vue 重渲染冲掉了，等这轮稳定后补回来
        if (!document.getElementById(ENTRY_BTN_ID)) {
            scheduleInject();
            startEntryWatchdog();   // 入口被冲掉说明工具栏重建了，重新起一轮查找
        }
    });
    // 只盯直接子节点：Vue 重建整块工具栏会命中，点赞数这类文本更新不会
    hostObserver.observe(host, { childList: true });
}

/** 路由切换 / 宿主被换掉之后，注入计时全部从头来过，不能沿用上一页的稳定窗口 */
function resetEntryState() {
    if (hostObserver) {
        hostObserver.disconnect();
        hostObserver = null;
    }
    observedHost = null;
    hostSeenAt = 0;
    hostQuietAt = 0;
}

/** 把注入的节点摘掉（连同外层包裹），路由切换前必须调用 */
function removeEntry() {
    const btn = document.getElementById(ENTRY_BTN_ID);
    if (!btn) return;
    const wrap = btn.closest('[data-bce="wrap"]');
    const target = wrap || btn;
    if (target.parentNode) target.parentNode.removeChild(target);
}

/**
 * 判断宿主容器是否仍处于 SSR 未水合状态。
 * 硬门禁：只要仍未水合，就不允许开始稳定期计时，也不受 ENTRY_MAX_WAIT_MS 兜底跳过。
 */
function isHostHydrating(host) {
    if (!host) return true;
    // 1) 宿主或其任意祖先仍带有 Vue 2 SSR 标记 -> 明确尚未水合
    let node = host;
    while (node) {
        if (typeof node.getAttribute === 'function' && node.getAttribute('data-server-rendered') !== null) {
            return true;
        }
        node = node.parentNode;
    }
    const app = document.getElementById('app');
    if (app && typeof app.getAttribute === 'function' && app.getAttribute('data-server-rendered') !== null) {
        return true;
    }
    // 2) B 站视频页通过 __INITIAL_STATE__.insertScripts 延迟拉取主包，
    //    即便未来切到 Vue 3 SSR（无 data-server-rendered），也需等 Vue 实例挂上后再注入
    const state = window.__INITIAL_STATE__;
    const isDeferredSsr = !!(state && Array.isArray(state.insertScripts) && state.insertScripts.length > 0);
    if (isDeferredSsr && app) {
        if (app.__vue__ || app.__vue_app__) return false;
        node = host;
        while (node) {
            if (node.__vue__ || node.__vue_app__ || node.__vueParentComponent) return false;
            node = node.parentNode;
        }
        return true;
    }
    return false;
}

function entryInjectAllowed() {
    // 1) 页面没 load 完，一律不碰 B 站 DOM
    if (pageLoadStamp < 0) return false;
    const loadedAgo = pageLoadStamp === 0 ? Infinity : Date.now() - pageLoadStamp;
    if (loadedAgo < 1200) return false;

    // 2) 宿主必须有效、已连在文档上、已完成 SSR 水合且非空（这些条件绝不能被超时兜底跳过）
    if (!observedHost || !observedHost.isConnected) return false;
    if (isHostHydrating(observedHost)) return false;
    if (observedHost.childElementCount === 0) return false;

    // 3) 宿主容器在水合完成后要稳定一段时间，说明 Vue 已经把这一轮渲染走完
    if (!hostSeenAt) return false;
    if (Date.now() - hostSeenAt > ENTRY_MAX_WAIT_MS) return true;
    return (Date.now() - hostQuietAt) >= ENTRY_STABLE_MS;
}

function tryInjectEntry() {
    if (document.getElementById(ENTRY_BTN_ID)) return true;

    const found = findEntryHost();
    if (!found) {
        // 首页这类没有注入位置的路由，计时清零，下次进视频页重新算
        resetEntryState();
        return false;
    }
    if (!found.host.isConnected) {
        // 宿主已经被 Vue 整个换掉，等下一次找到新的容器
        resetEntryState();
        return false;
    }
    if (pageLoadStamp < 0 || isHostHydrating(found.host)) {
        // 页面尚未 load 或 SSR 尚未水合：不把未水合的静态节点算进稳定期，
        // 避免水合刚结束就立刻放行，更避免水合前提前注入打断 Vue 水合
        resetEntryState();
        return false;
    }
    if (observedHost !== found.host) observeEntryHost(found.host);
    if (!entryInjectAllowed()) return false;

    try {
        found.host.appendChild(found.build());
        syncDarkTheme();
        return true;
    } catch (e) {
        return false;   // 容器正好被 Vue 换掉，等下一轮
    }
}

/** 合并短时间内的多次触发，避免频繁操作 DOM */
function scheduleInject(delay = 400) {
    if (injectTimer) return;
    injectTimer = setTimeout(() => {
        injectTimer = null;
        let injected = false;
        try { injected = tryInjectEntry(); } catch (e) { /* 不污染宿主页面 */ }
        // 这一枪没成，而且还在查找窗口内，就交给看门狗接着补，
        // 避免重试链断在一次失败上（窗口外不重启，免得定时器无限续命）
        if (!injected && watchdogDeadline > Date.now()) startEntryWatchdog();
    }, delay);
}

/**
 * 看门狗：入口补枪不能只靠 DOM 事件。
 * 页面渲染完就彻底安静了 —— 不再有变动、也就不会再触发重试，
 * 于是入口永远不出现，表现为「从首页点进视频页没有入口，刷新一下就好了」。
 * 所以这里独立于 DOM 事件按固定间隔补枪：
 *   快节奏（400ms）找 30 秒，找不到就降到 2 秒继续盯，直到注入成功。
 * 注入成功后整个定时器停掉，页面正常时零开销。
 */
function startEntryWatchdog() {
    watchdogDeadline = Date.now() + ENTRY_WATCHDOG_FAST_MAX;
    if (watchdogTimer) return;

    const tick = () => {
        let injected = false;
        try { injected = tryInjectEntry(); } catch (e) { /* 不污染宿主页面 */ }
        if (injected) {
            stopEntryWatchdog();
            return;
        }
        // 快找阶段结束（页面可能长期没有可用宿主）就降频，别一直高频轮询
        const fast = Date.now() <= watchdogDeadline;
        if (fast !== watchdogFast) {
            watchdogFast = fast;
            clearInterval(watchdogTimer);
            watchdogTimer = setInterval(tick, fast ? ENTRY_WATCHDOG_FAST_MS : ENTRY_WATCHDOG_SLOW_MS);
        }
    };

    watchdogFast = true;
    watchdogTimer = setInterval(tick, ENTRY_WATCHDOG_FAST_MS);
}

function stopEntryWatchdog() {
    if (watchdogTimer) {
        clearInterval(watchdogTimer);
        watchdogTimer = null;
    }
    watchdogDeadline = 0;
}

// ---------- 全站评论区内置导出入口（<bili-comments> Shadow DOM + 旧版兜底） ----------
let commentScanTimer = null;
let commentClickTimer = null;
let commentClickHooked = false;
let selectedTargetContext = null;

function openPanelForTarget(target = {}) {
    togglePanel(true);
    const bvidInput = document.getElementById('video-bvid');
    if (bvidInput && target && target.display) {
        bvidInput.value = target.display;
        bvidTouched = true;
        selectedTargetContext = {
            display: target.display,
            type: target.type || 0,
            oid: target.oid ? String(target.oid) : '',
            bvid: target.bvid || '',
            title: target.title || '',
            sourceEl: target.sourceEl || null
        };
    }
    switchTab('video');
    syncInputActions();
}

function hasChildAttr(parent, attr, val) {
    if (!parent || !parent.children) return false;
    for (const child of parent.children) {
        if (child && typeof child.getAttribute === 'function' && child.getAttribute(attr) === val) {
            return true;
        }
    }
    return false;
}

function getCommentEntryVariant(bc) {
    if (bc && typeof bc.closest === 'function' && bc.closest('.bili-dyn-item')) {
        return 'compact';
    }
    const pathname = stripLocalePrefix(window.location.pathname || '');
    if (/^\/(?:video|list|medialist\/play)\//.test(pathname)
        || /^\/bangumi\/play\//.test(pathname)
        || isDynamicDetailRoute()
        || document.getElementById(ENTRY_BTN_ID)) {
        return 'ghost';
    }
    return 'soft';
}

function injectBiliCommentsEntry(bc) {
    if (!bc || pageLoadStamp < 0 || isHostHydrating(bc)) return false;
    const srRoot = bc.shadowRoot;
    const hdr = srRoot && typeof srRoot.querySelector === 'function'
        ? srRoot.querySelector('bili-comments-header-renderer')
        : null;
    const hdrRoot = hdr && hdr.shadowRoot;
    const navbar = hdrRoot && typeof hdrRoot.querySelector === 'function'
        ? hdrRoot.querySelector('#navbar')
        : null;
    if (!navbar) return false;

    if (hasChildAttr(navbar, 'data-bce-comment-entry', '1')) return false;

    if (!hasChildAttr(hdrRoot, 'data-bce-shadow-style', '1')) {
        const styleEl = document.createElement('style');
        styleEl.setAttribute('data-bce-shadow-style', '1');
        styleEl.textContent = BCE_SHADOW_CSS;
        hdrRoot.appendChild(styleEl);
    }

    const variant = getCommentEntryVariant(bc);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `bce-comment-entry bce-variant-${variant}`
        + (isPageDark() ? ' bce-dark' : '')
        + (isExporting ? ' is-exporting' : '');
    btn.setAttribute('data-bce-comment-entry', '1');
    btn.setAttribute('aria-label', '导出该评论区');
    btn.title = '导出该评论区';
    btn.innerHTML = ENTRY_ICON_SVG + `<span>${isExporting ? '导出中…' : '导出评论'}</span>`;
    btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const target = readBiliCommentsTarget(bc);
        const ctx = getPageContext();
        if (target) {
            const bvid = target.type === 1 ? safeAvidToBvid(target.oid) : '';
            const display = formatTargetDisplay(target.type, target.oid, { bvid });
            const title = getTargetTitle({
                type: target.type,
                oid: target.oid,
                bvid,
                title: (ctx.title && isSamePageTarget(target, ctx)) ? ctx.title : ''
            }, bc);
            openPanelForTarget({ type: target.type, oid: target.oid, bvid, display, title, sourceEl: bc });
        } else {
            openPanelForTarget({
                type: ctx.type,
                oid: ctx.oid,
                bvid: ctx.bvid,
                display: ctx.display || ctx.bvid || '',
                title: ctx.title || '',
                sourceEl: bc
            });
        }
    });

    navbar.appendChild(btn);
    return true;
}

function injectLegacyCommentEntries() {
    if (pageLoadStamp < 0 || typeof document.querySelectorAll !== 'function') return 0;
    const hostSpecs = [
        { selector: '.reply-navigation .nav-bar', isBbHeader: false },
        { selector: '.bb-comment .comment-header', isBbHeader: true }
    ];
    let injectedCount = 0;
    for (const spec of hostSpecs) {
        const hosts = document.querySelectorAll(spec.selector);
        if (!hosts || !hosts.length) continue;
        for (const host of hosts) {
            if (!host || !host.isConnected || !host.childElementCount) continue;
            if (isHostHydrating(host)) continue;
            if (hasChildAttr(host, 'data-bce-comment-entry', '1')) continue;

            // 多卡片场景（如活动话题页）在容器首次挂载时就尝试捕获对应的目标快照
            const initialTarget = readLegacyCommentTarget(host);
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'bili-cmt-comment-entry'
                + (spec.isBbHeader ? ' bili-cmt-comment-entry-legacy' : '')
                + (isPageDark() ? ' bili-cmt-dark' : '')
                + (isExporting ? ' is-exporting' : '');
            btn.setAttribute('data-bce-comment-entry', '1');
            btn.setAttribute('aria-label', '导出该评论区');
            btn.title = '导出该评论区';
            btn.innerHTML = ENTRY_ICON_SVG + `<span>${isExporting ? '导出中…' : '导出评论'}</span>`;
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const target = readLegacyCommentTarget(host, { allowPerfFallback: false })
                    || initialTarget
                    || readLegacyCommentTarget(host, { allowPerfFallback: true });
                const ctx = getPageContext();
                if (target) {
                    const bvid = target.type === 1 ? safeAvidToBvid(target.oid) : '';
                    const display = formatTargetDisplay(target.type, target.oid, { bvid });
                    const title = getTargetTitle({
                        type: target.type,
                        oid: target.oid,
                        bvid,
                        title: (ctx.title && isSamePageTarget(target, ctx)) ? ctx.title : ''
                    }, host);
                    openPanelForTarget({ type: target.type, oid: target.oid, bvid, display, title, sourceEl: host });
                } else {
                    openPanelForTarget({
                        type: ctx.type,
                        oid: ctx.oid,
                        bvid: ctx.bvid,
                        display: ctx.display || ctx.bvid || '',
                        title: ctx.title || '',
                        sourceEl: host
                    });
                }
            });
            host.appendChild(btn);
            injectedCount++;
        }
    }
    return injectedCount;
}

function scanCommentSectionEntries() {
    if (typeof document.querySelectorAll !== 'function') return 0;
    let injectedCount = 0;
    const bcs = document.querySelectorAll('bili-comments');
    if (bcs && bcs.length > 0) {
        for (const bc of bcs) {
            try {
                if (injectBiliCommentsEntry(bc)) injectedCount++;
            } catch (e) { /* 不污染宿主组件 */ }
        }
    }
    try {
        injectedCount += injectLegacyCommentEntries();
    } catch (e) { /* 忽略 */ }
    return injectedCount;
}

function startCommentScanner() {
    if (!commentClickHooked && typeof document.addEventListener === 'function') {
        commentClickHooked = true;
        document.addEventListener('click', (e) => {
            const t = e && e.target;
            if (!t || typeof t.closest !== 'function') return;
            if (t.closest('.bili-dyn-action, [data-type="comment"], .comment-btn, .reply-btn, .comment-tab, .nav-tab__item, .n-dynamic')) {
                if (commentClickTimer) clearTimeout(commentClickTimer);
                commentClickTimer = setTimeout(() => {
                    commentClickTimer = null;
                    try { scanCommentSectionEntries(); } catch (err) { /* 忽略 */ }
                }, 450);
            }
        }, true);
    }
    if (commentScanTimer) return;
    commentScanTimer = setInterval(() => {
        if (typeof document !== 'undefined' && document.hidden) return;
        try { scanCommentSectionEntries(); } catch (e) { /* 忽略 */ }
    }, 1200);
    if (commentScanTimer && typeof commentScanTimer.unref === 'function') {
        commentScanTimer.unref();
    }
}

function stopCommentScanner() {
    if (commentScanTimer) {
        clearInterval(commentScanTimer);
        commentScanTimer = null;
    }
    if (commentClickTimer) {
        clearTimeout(commentClickTimer);
        commentClickTimer = null;
    }
}

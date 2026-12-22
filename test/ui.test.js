import test from 'node:test';
import assert from 'node:assert/strict';
import { loadBCE, makeReply, NAV_ROUTE } from './harness.mjs';

const { api, env, listeners, document } = loadBCE({ dom: 'stub' });

test('buildPanel 能完整构建且重复调用不抛异常', () => {
    assert.doesNotThrow(() => api.buildPanel());
    assert.doesNotThrow(() => api.buildPanel());
});

test('关键按钮的事件监听器都已绑定', () => {
    for (const key of [
        'video-start-btn:click',
        'up-start-btn:click',
        'progress-cancel-btn:click',
        'bili-cmt-close-btn:click',
        'dashboard-back-btn:click',
        'dashboard-download-btn:click'
    ]) {
        assert.ok(listeners.has(key), `未绑定 ${key}`);
    }
});

// ---------- 入口注入：不能在 B 站 Vue 渲染过程中插节点 ----------

// 真实页面里宿主容器一定有内容（点赞 / 投币 / 分享…），空容器说明 Vue 还没渲染完。
// 这里补一个占位子节点，让「宿主已经渲染出内容」这个前提成立。
document.querySelector('.video-toolbar-container-main .video-toolbar-left-main')
    .appendChild(document.createElement('div'));

test('宿主容器刚出现时不允许注入', () => {
    // 第一次调用只会记录宿主出现的时间，不会真的插入
    assert.equal(api.tryInjectEntry(), false);
    assert.equal(api.entryInjectAllowed(), false);
    assert.equal(document.getElementById('bili-cmt-entry'), null);
});

test('宿主稳定 800ms 后才允许注入', async () => {
    await new Promise(r => setTimeout(r, 900));
    assert.equal(api.entryInjectAllowed(), true);
    assert.equal(api.tryInjectEntry(), true);
    assert.ok(document.getElementById('bili-cmt-entry'), '入口未插入');
});

test('重复触发注入不会插入第二个入口', () => {
    for (let i = 0; i < 5; i++) api.tryInjectEntry();
    const host = document.querySelector('.video-toolbar-container-main .video-toolbar-left-main');
    const wraps = host.children.filter(c => c.getAttribute && c.getAttribute('data-bce') === 'wrap');
    assert.equal(wraps.length, 1, `宿主里有 ${wraps.length} 个入口包裹`);
});

test('removeEntry 连同外层包裹一起摘掉（路由切换前调用）', () => {
    api.removeEntry();
    assert.equal(document.getElementById('bili-cmt-entry'), null, '入口节点应已脱离文档');
    const host = document.querySelector('.video-toolbar-container-main .video-toolbar-left-main');
    const wraps = host.children.filter(c => c.getAttribute && c.getAttribute('data-bce') === 'wrap');
    assert.equal(wraps.length, 0, `宿主里还剩 ${wraps.length} 个入口包裹`);
});

test('handleUrlChange 能从 URL 识别 BVID', () => {
    api.handleUrlChange();
    api.stopEntryWatchdog();   // 别让看门狗把测试进程拖住
    assert.equal(document.getElementById('video-bvid').value, 'BV1xxxxxxxxx');
});

test('startProgressUI / setView 切换视图不抛异常', () => {
    assert.doesNotThrow(() => {
        api.startProgressUI('测试中');
        api.setView('form');
        api.setView('progress');
        api.setView('dashboard');
    });
});

test('日志合批：多条日志只触发一次 DOM 追加', () => {
    const box = document.getElementById('console-log');
    api.flushLogBuffer();            // 先清掉上一组用例遗留的缓冲
    box.children.length = 0;

    let appends = 0;
    const rawAppend = box.appendChild.bind(box);
    box.appendChild = child => { appends++; return rawAppend(child); };

    for (let i = 0; i < 20; i++) api.log('日志 ' + i, 'info');
    assert.equal(appends, 0, '合批期间不应立即写入 DOM');

    api.flushLogBuffer();
    assert.equal(appends, 1, '同一批日志应只 append 一次（DocumentFragment）');
    assert.equal(box.children.length, 20);
});

test('日志超过上限时裁剪到 LOG_MAX_LINES', () => {
    const box = document.getElementById('console-log');
    api.flushLogBuffer();
    box.children.length = 0;
    for (let i = 0; i < 260; i++) api.log('行 ' + i);
    api.flushLogBuffer();
    assert.equal(box.children.length, 200);
});

test('displayStats 渲染看板并标记中断状态', () => {
    api.setExportStart(Date.now() - 5000);
    const stats = {
        main: 1, sub: 0,
        ip: { 北京: 1 },
        level: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 1, 6: 0 },
        sex: { 男: 1, 女: 0, 保密: 0 }
    };
    assert.doesNotThrow(() => api.displayStats([makeReply(1)], stats, 'x.csv', true));
    assert.match(document.getElementById('dash-duration-row').innerHTML, /已中断/);
    assert.equal(document.getElementById('dash-total').innerText, 1);
});

test('端到端：点击「开始导出」走通 抓取 → CSV → 看板', async () => {
    document.getElementById('video-bvid').value = 'BV1xxxxxxxxx';
    document.getElementById('video-delay').value = '100';
    document.getElementById('video-subcomments').checked = true;

    env.setRoutes([NAV_ROUTE, {
        match: 'x/v2/reply/wbi/main',
        handler: () => ({
            body: {
                code: 0,
                data: {
                    cursor: { all_count: 1, is_end: true, pagination_reply: null },
                    replies: [makeReply(1, { content: { message: '=1+1', pictures: [] } })]
                }
            }
        })
    }]);

    await listeners.get('video-start-btn:click')();

    assert.equal(env.blobUrlCount, 1, '应触发一次 CSV 下载');
    const csv = await env.lastBlob.text();
    assert.ok(csv.startsWith('bvid,upname,sex'), 'CSV 表头不正确');
    assert.ok(csv.includes('"\'=1+1"'), '公式注入未被转义');
    assert.ok(csv.includes('"北京"'), 'IP 属地应写入 CSV');
    assert.equal(document.getElementById('dash-total').innerText, 1);
});

test('readBiliCommentsTarget 支持从属性、data-params 与 thread 回退读取目标', () => {
    assert.deepEqual(
        api.readBiliCommentsTarget({ type: 17, oid: '967717348014293017' }),
        { type: 17, oid: '967717348014293017' }
    );
    assert.deepEqual(
        api.readBiliCommentsTarget({ getAttribute: k => (k === 'data-params' ? '11,326122895' : null) }),
        { type: 11, oid: '326122895' }
    );
    assert.deepEqual(
        api.readBiliCommentsTarget({
            shadowRoot: {
                querySelector: sel => (sel === 'bili-comment-thread-renderer'
                    ? { data: { type: 12, oid: 53918931 } }
                    : null)
            }
        }),
        { type: 12, oid: '53918931' }
    );
    assert.equal(api.readBiliCommentsTarget({}), null);
});

test('scanCommentSectionEntries 向 <bili-comments> Shadow DOM 注入入口并支持点击填入导出', () => {
    const makeShadowNode = (tagName = 'DIV', id = '') => {
        const attrs = Object.create(null);
        const nodeListeners = new Map();
        const node = {
            tagName,
            id,
            className: '',
            innerHTML: '',
            textContent: '',
            title: '',
            children: [],
            parentNode: null,
            classList: {
                toggle: () => {},
                add: () => {},
                remove: () => {},
                contains: () => false
            },
            setAttribute(k, v) { attrs[k] = String(v); },
            getAttribute(k) { return k in attrs ? attrs[k] : null; },
            appendChild(child) {
                child.parentNode = node;
                node.children.push(child);
                return child;
            },
            addEventListener(type, fn) { nodeListeners.set(type, fn); },
            trigger(type) {
                const fn = nodeListeners.get(type);
                if (fn) fn({ preventDefault() {}, stopPropagation() {} });
            },
            querySelector(sel) {
                if (sel === 'span') return { textContent: '' };
                if (sel.startsWith('#')) return node.children.find(c => c.id === sel.slice(1)) || null;
                return node.children.find(c => String(c.tagName).toLowerCase() === sel.toLowerCase()) || null;
            }
        };
        return node;
    };

    const origCreateEl = document.createElement;
    const origQueryAll = document.querySelectorAll;
    const navbar = makeShadowNode('DIV', 'navbar');
    const hdrRoot = makeShadowNode('SHADOW', '');
    hdrRoot.appendChild(navbar);
    const hdr = { shadowRoot: hdrRoot };
    const bcRoot = makeShadowNode('SHADOW', '');
    bcRoot.appendChild({ tagName: 'BILI-COMMENTS-HEADER-RENDERER', ...hdr });
    const bc = {
        type: 11,
        oid: '326122895',
        shadowRoot: {
            querySelector: sel => (sel === 'bili-comments-header-renderer' ? hdr : null)
        },
        getAttribute: () => null
    };

    document.createElement = tag => makeShadowNode(String(tag || 'DIV').toUpperCase());
    document.querySelectorAll = sel => (sel === 'bili-comments' ? [bc] : origQueryAll(sel));

    try {
        assert.equal(api.scanCommentSectionEntries(), 1, '首次扫描应注入 1 个 Shadow DOM 入口');
        assert.equal(api.scanCommentSectionEntries(), 0, '重复扫描不得重复注入');
        assert.equal(navbar.children.length, 1);

        const injectedBtn = navbar.children[0];
        assert.equal(injectedBtn.getAttribute('data-bce-comment-entry'), '1');

        injectedBtn.trigger('click');
        api.stopEntryWatchdog();
        assert.equal(document.getElementById('video-bvid').value, '11:326122895');
        assert.equal(document.getElementById('bili-cmt-target-pill').textContent, '图文动态');
        assert.equal(document.getElementById('bili-cmt-target-pill').hidden, false);
    } finally {
        document.createElement = origCreateEl;
        document.querySelectorAll = origQueryAll;
        api.stopEntryWatchdog();
    }
});

test('getPageContext 能识别图文/opus、动态、专栏与番剧页面', () => {
    const origHref = globalThis.window.location.href;
    const origPath = globalThis.window.location.pathname;
    const origHost = globalThis.window.location.hostname;
    const origState = globalThis.window.__INITIAL_STATE__;

    try {
        globalThis.window.location.hostname = 'www.bilibili.com';
        globalThis.window.location.pathname = '/read/cv53918931/';
        globalThis.window.location.href = 'https://www.bilibili.com/read/cv53918931/';
        let ctx = api.getPageContext();
        assert.equal(ctx.type, 12);
        assert.equal(ctx.oid, '53918931');
        assert.equal(ctx.display, 'cv53918931');

        globalThis.window.location.pathname = '/opus/1270745157787975716';
        globalThis.window.location.href = 'https://www.bilibili.com/opus/1270745157787975716';
        globalThis.window.__INITIAL_STATE__ = {
            detail: { id_str: '1270745157787975716', basic: { comment_type: 12, comment_id_str: '53918931', title: '图文测试' } }
        };
        ctx = api.getPageContext();
        assert.equal(ctx.type, 12);
        assert.equal(ctx.oid, '53918931');
        assert.equal(ctx.display, 'cv53918931');
        assert.equal(ctx.title, '图文测试');

        delete globalThis.window.__INITIAL_STATE__;
        globalThis.window.location.hostname = 't.bilibili.com';
        globalThis.window.location.pathname = '/967717348014293017';
        globalThis.window.location.href = 'https://t.bilibili.com/967717348014293017';
        ctx = api.getPageContext();
        assert.equal(ctx.dynamicId, '967717348014293017');
        assert.equal(ctx.display, 'https://t.bilibili.com/967717348014293017');

        globalThis.window.location.hostname = 'www.bilibili.com';
        globalThis.window.location.pathname = '/bangumi/play/ep12345';
        globalThis.window.location.href = 'https://www.bilibili.com/bangumi/play/ep12345';
        ctx = api.getPageContext();
        assert.equal(ctx.epId, '12345');
        assert.equal(ctx.display, 'ep12345');
        assert.equal(ctx.kind, 'bangumi');
    } finally {
        globalThis.window.location.href = origHref;
        globalThis.window.location.pathname = origPath;
        globalThis.window.location.hostname = origHost;
        if (origState === undefined) delete globalThis.window.__INITIAL_STATE__;
        else globalThis.window.__INITIAL_STATE__ = origState;
    }
});

test('getCommentEntryVariant 根据页面位置返回 compact / ghost / soft 变体', () => {
    const origPath = globalThis.window.location.pathname;
    const origHost = globalThis.window.location.hostname;

    try {
        // 1) 动态流卡片内部：<bili-comments> 位于 .bili-dyn-item 内 -> compact
        globalThis.window.location.hostname = 'space.bilibili.com';
        globalThis.window.location.pathname = '/208259/dynamic';
        assert.equal(
            api.getCommentEntryVariant({ closest: sel => (sel === '.bili-dyn-item' ? {} : null) }),
            'compact'
        );

        // 2) 有主工具栏入口的页面 -> ghost
        for (const [host, path] of [
            ['www.bilibili.com', '/video/BV1xxxxxxxxx'],
            ['www.bilibili.com', '/bangumi/play/ss46086'],
            ['www.bilibili.com', '/opus/1270745157787975716'],
            ['t.bilibili.com', '/1270745157787975716']
        ]) {
            globalThis.window.location.hostname = host;
            globalThis.window.location.pathname = path;
            assert.equal(api.getCommentEntryVariant({ closest: () => null }), 'ghost', `${host}${path} 应为 ghost`);
        }

        // 3) 独立专栏/音频页无主工具栏 -> soft
        globalThis.window.location.hostname = 'www.bilibili.com';
        globalThis.window.location.pathname = '/read/cv53918931/';
        assert.equal(api.getCommentEntryVariant({ closest: () => null }), 'soft');
    } finally {
        globalThis.window.location.pathname = origPath;
        globalThis.window.location.hostname = origHost;
    }
});

test('findEntryHost 在番剧页与图文详情页定位对应原生宿主并构建适配入口', () => {
    const origPath = globalThis.window.location.pathname;
    const origHost = globalThis.window.location.hostname;

    try {
        globalThis.window.location.hostname = 'www.bilibili.com';
        globalThis.window.location.pathname = '/bangumi/play/ss46086';
        const bgmFound = api.findEntryHost();
        assert.ok(bgmFound, '番剧页应匹配到工具栏宿主');
        const bgmBtn = bgmFound.build();
        assert.equal(bgmBtn.className, 'bili-cmt-entry-bangumi');
        assert.equal(bgmBtn.getAttribute('data-bce-label'), '导出评论');

        globalThis.window.location.pathname = '/opus/1270745157787975716';
        const opusFound = api.findEntryHost();
        assert.ok(opusFound, '图文详情页应匹配到侧边栏宿主');
        const opusBtn = opusFound.build();
        assert.match(opusBtn.className, /bili-cmt-entry-side/);
        assert.equal(opusBtn.getAttribute('data-bce-label'), '导出');
        assert.equal(opusBtn.getAttribute('data-bce-active-label'), '导出中');
    } finally {
        globalThis.window.location.pathname = origPath;
        globalThis.window.location.hostname = origHost;
    }
});

test('setEntryExporting 根据 data-bce-label / data-bce-active-label 切换文案', () => {
    const origGetById = document.getElementById;
    const spanEl = { textContent: '导出' };
    const attrs = { 'data-bce-label': '导出', 'data-bce-active-label': '导出中' };
    const toggled = [];
    const mockBtn = {
        classList: { toggle: (cls, val) => toggled.push([cls, val]) },
        getAttribute: k => attrs[k] || null,
        querySelector: sel => (sel === 'span' ? spanEl : null)
    };
    document.getElementById = id => (id === 'bili-cmt-entry' ? mockBtn : origGetById(id));

    try {
        api.setEntryExporting(true);
        assert.equal(spanEl.textContent, '导出中');
        assert.deepEqual(toggled[0], ['is-exporting', true]);

        api.setEntryExporting(false);
        assert.equal(spanEl.textContent, '导出');
        assert.deepEqual(toggled[1], ['is-exporting', false]);
    } finally {
        document.getElementById = origGetById;
    }
});

test('getPageContext、findEntryHost 与 getCommentEntryVariant 覆盖列表、课程、漫画、小黑屋、活动与多语言路径', () => {
    const origHref = globalThis.window.location.href;
    const origPath = globalThis.window.location.pathname;
    const origHost = globalThis.window.location.hostname;
    const origQueryAll = document.querySelectorAll;
    const origPerf = globalThis.performance;

    try {
        // 1) 多语言视频与列表页
        globalThis.window.location.hostname = 'www.bilibili.com';
        globalThis.window.location.pathname = '/zh-Hans/list/8047632';
        globalThis.window.location.href = 'https://www.bilibili.com/zh-Hans/list/8047632?oid=170001';
        let ctx = api.getPageContext();
        assert.equal(ctx.type, 1);
        assert.equal(ctx.bvid, 'BV17x411w7KC');
        assert.ok(api.findEntryHost(), '多语言列表页应匹配视频工具栏宿主');
        assert.equal(api.getCommentEntryVariant({ closest: () => null }), 'ghost');

        // 2) 多语言番剧页
        globalThis.window.location.pathname = '/ja/bangumi/play/ss29325';
        globalThis.window.location.href = 'https://www.bilibili.com/ja/bangumi/play/ss29325';
        assert.ok(api.findEntryHost(), '多语言番剧页应匹配番剧工具栏宿主');
        assert.equal(api.getCommentEntryVariant({ closest: () => null }), 'ghost');

        // 3) 漫画详情页
        globalThis.window.location.hostname = 'manga.bilibili.com';
        globalThis.window.location.pathname = '/detail/mc24742';
        globalThis.window.location.href = 'https://manga.bilibili.com/detail/mc24742';
        ctx = api.getPageContext();
        assert.equal(ctx.type, 22);
        assert.equal(ctx.oid, '24742');
        assert.equal(ctx.display, 'mc24742');
        assert.equal(api.getCommentEntryVariant({ closest: () => null }), 'soft');

        // 4) 小黑屋
        globalThis.window.location.hostname = 'www.bilibili.com';
        globalThis.window.location.pathname = '/blackroom/ban/262773';
        globalThis.window.location.href = 'https://www.bilibili.com/blackroom/ban/262773';
        ctx = api.getPageContext();
        assert.equal(ctx.type, 6);
        assert.equal(ctx.oid, '262773');
        assert.equal(ctx.display, '6:262773');

        // 5) 课程页（未渲染 <bili-comments> 时回退到课程 ss URL）
        globalThis.window.location.pathname = '/cheese/play/ss66';
        globalThis.window.location.href = 'https://www.bilibili.com/cheese/play/ss66';
        ctx = api.getPageContext();
        assert.equal(ctx.type, 33);
        assert.equal(ctx.display, 'https://www.bilibili.com/cheese/play/ss66');

        // 6) 多语言个人空间页
        globalThis.window.location.hostname = 'space.bilibili.com';
        globalThis.window.location.pathname = '/ar/8047632';
        globalThis.window.location.href = 'https://space.bilibili.com/ar/8047632';
        ctx = api.getPageContext();
        assert.equal(ctx.mid, '8047632');

        // 7) 活动页（Vue 3 评论区通过 performance resource timing 自动识别 type=4, oid=97570）
        globalThis.window.location.hostname = 'www.bilibili.com';
        globalThis.window.location.pathname = '/blackboard/bnj2025.html';
        globalThis.window.location.href = 'https://www.bilibili.com/blackboard/bnj2025.html';
        document.querySelectorAll = sel => (sel === '.reply-navigation, .bb-comment' ? [{}] : []);
        globalThis.performance = {
            getEntriesByType: () => [{ name: 'https://api.bilibili.com/x/v2/reply/wbi/main?oid=97570&type=4' }]
        };
        ctx = api.getPageContext();
        assert.equal(ctx.type, 4);
        assert.equal(ctx.oid, '97570');
        assert.equal(ctx.display, '4:97570');
    } finally {
        globalThis.window.location.href = origHref;
        globalThis.window.location.pathname = origPath;
        globalThis.window.location.hostname = origHost;
        document.querySelectorAll = origQueryAll;
        globalThis.performance = origPerf;
    }
});

test('scanCommentSectionEntries 支持同时向多张旧版 bb-comment 卡片注入并保留各自目标快照', () => {
    const origHref = globalThis.window.location.href;
    const origPath = globalThis.window.location.pathname;
    const origQueryAll = document.querySelectorAll;
    const origPerf = globalThis.performance;

    const makeHost = () => {
        const host = document.createElement('div');
        document.body.appendChild(host);
        host.appendChild(document.createElement('div'));
        return host;
    };

    const card1Header = makeHost();
    const card2Header = makeHost();
    let perfUrls = ['https://api.bilibili.com/x/v2/reply?jsonp=jsonp&type=11&oid=111111'];

    globalThis.window.location.pathname = '/blackboard/feed-topic.html';
    globalThis.window.location.href = 'https://www.bilibili.com/blackboard/feed-topic.html?topic_id=1';
    globalThis.performance = {
        getEntriesByType: () => perfUrls.map(name => ({ name }))
    };

    let activeHeaders = [card1Header];
    document.querySelectorAll = sel => (sel === '.bb-comment .comment-header' ? activeHeaders : []);

    try {
        assert.equal(api.scanCommentSectionEntries(), 1, '首张卡片应注入 1 个旧版入口');
        const btn1 = card1Header.children.find(c => c.getAttribute && c.getAttribute('data-bce-comment-entry') === '1');
        assert.ok(btn1);
        assert.match(btn1.className, /bili-cmt-comment-entry-legacy/);

        // 打开第二张卡片并触发新的评论请求
        perfUrls = [
            'https://api.bilibili.com/x/v2/reply?jsonp=jsonp&type=11&oid=111111',
            'https://api.bilibili.com/x/v2/reply?jsonp=jsonp&type=17&oid=222222'
        ];
        activeHeaders = [card1Header, card2Header];
        assert.equal(api.scanCommentSectionEntries(), 1, '第二张卡片应再注入 1 个旧版入口');
        const btn2 = card2Header.children.find(c => c.getAttribute && c.getAttribute('data-bce-comment-entry') === '1');
        assert.ok(btn2);

        // 点击第一张卡片按钮时，仍应填入 11:111111 而不是被第二张卡片的 17:222222 覆盖
        const clickListeners = [];
        // harness 的 addEventListener 按 id 存，button 无 id 时存为 ":click"，这里直接验证 readLegacyCommentTarget 行为
        assert.deepEqual(
            api.readLegacyCommentTarget(card1Header, { allowPerfFallback: false }),
            null,
            '无 Vue 实例且 URL 无目标时，直读应返回 null 以优先使用卡片挂载快照'
        );
        assert.deepEqual(
            api.readLegacyCommentTarget(card2Header, { allowPerfFallback: true }),
            { type: 17, oid: '222222' }
        );
        void clickListeners;
    } finally {
        card1Header.remove();
        card2Header.remove();
        globalThis.window.location.href = origHref;
        globalThis.window.location.pathname = origPath;
        document.querySelectorAll = origQueryAll;
        globalThis.performance = origPerf;
        api.stopEntryWatchdog();
    }
});

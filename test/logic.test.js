import test from 'node:test';
import assert from 'node:assert/strict';
import { loadBCE, makeReply, NAV_ROUTE } from './harness.mjs';

const { api, env } = loadBCE({ dom: 'null' });

const cursor = (next, end) => ({
    all_count: 3,
    is_end: end,
    pagination_reply: next ? { next_offset: next } : null
});

// ---------------------------------------------------------------- 纯函数

test('md5 与标准向量一致', () => {
    assert.equal(api.md5('abc'), '900150983cd24fb0d6963f7d28e17f72');
    assert.equal(api.md5(''), 'd41d8cd98f00b204e9800998ecf8427e');
    assert.equal(api.md5('中文'), 'a7bac2239fcdcb3a067903d8077c4a07');
});

test('BV / AV 双向转换', () => {
    assert.equal(api.bvid2avid('BV1xxxxxxxxx'), 993635655530436);
    assert.equal(api.avid2bvid(993635655530436n), 'BV1xxxxxxxxx');
    assert.equal(api.avid2bvid(170001n), 'BV17x411w7KC');
});

test('normalizeBvid 拒绝非法长度与字符', () => {
    assert.equal(api.normalizeBvid('BV1xxxxxxxxx'), 'BV1xxxxxxxxx');
    assert.equal(api.normalizeBvid('bv1xXxXxXxXx'), 'BV1xXxXxXxXx'); // 仅规范化前缀
    assert.equal(api.normalizeBvid('BV1!!!!!!!!!'), null);
    assert.equal(api.normalizeBvid('BV1xxxxxxxx'), null);
    assert.equal(api.normalizeBvid('BV1xxxxxxxxxxx'), null);
    assert.equal(api.normalizeBvid(''), null);
});

test('parseOidInput 支持 BV / av / 链接 / 纯数字', () => {
    assert.deepEqual(api.parseOidInput('BV1xxxxxxxxx'), { oid: '993635655530436', bvid: 'BV1xxxxxxxxx' });
    assert.deepEqual(api.parseOidInput('https://www.bilibili.com/video/BV1xxxxxxxxx?p=2'),
        { oid: '993635655530436', bvid: 'BV1xxxxxxxxx' });
    assert.deepEqual(api.parseOidInput('av170001'), { oid: '170001', bvid: 'BV17x411w7KC' });
    assert.deepEqual(api.parseOidInput('170001'), { oid: '170001', bvid: 'BV17x411w7KC' });
    assert.equal(api.parseOidInput('BV1!!!!!!!!!'), null);
    assert.equal(api.parseOidInput('随便乱输'), null);
});

test('Wbi 签名与官方文档示例逐字节一致', () => {
    const realNow = Date.now;
    Date.now = () => 1702204169000;
    try {
        const url = api.signWbiUrl('https://api.bilibili.com/x/test', { foo: '114', bar: '514', zab: 1919810 },
            '7cd084941338484aae1ad9425b84077c', '4932caff0ff746eab6f01bf08b70ac45');
        assert.equal(url,
            'https://api.bilibili.com/x/test?bar=514&foo=114&wts=1702204169&zab=1919810&w_rid=8f6f2b5b3d485fe1886cec6a0be8c5d4');
    } finally {
        Date.now = realNow;
    }
});

test('CSV 字段转义与公式注入防护', () => {
    assert.equal(api.escapeCSVField('=1+1'), '"\'=1+1"');
    assert.equal(api.escapeCSVField('@SUM(A1)'), '"\'@SUM(A1)"');
    assert.equal(api.escapeCSVField('普通"文本'), '"普通""文本"');
    assert.equal(api.escapeCSVField(null), '""');
    assert.equal(api.escapeCSVField(0), '"0"');
});

test('buildCSVBlob 分块输出内容完整（含 BOM、表头、末行）', async () => {
    const rows = Array.from({ length: 2500 }, (_, i) => ({ // 跨过 CSV_CHUNK_ROWS=2000 的分块边界
        bvid: 'BV1xxxxxxxxx', upname: 'u' + i, sex: '男', content: 'c' + i, pictures: '',
        rpid: i, oid: 1, mid: 2, parent: 0, fans_grade: 0, ctime: 1, like: 0, level: 5, location: '北京'
    }));
    const blob = api.buildCSVBlob(rows);

    // Blob.text() 解码时会吞掉 BOM，必须直接看字节
    const head = new Uint8Array(await blob.arrayBuffer()).slice(0, 3);
    assert.deepEqual([...head], [0xEF, 0xBB, 0xBF], '缺少 UTF-8 BOM');

    const text = await blob.text();
    assert.ok(text.startsWith('bvid,upname,sex'), '缺少表头');
    const lines = text.trim().split('\r\n');
    assert.equal(lines.length, 2501, '表头 + 2500 行');
    assert.ok(lines[1].includes('"u0"'));
    assert.ok(lines[2500].includes('"u2499"'));
});

test('错误码映射与数值收敛', () => {
    assert.equal(api.describeApiError(12002, 'x'), '该评论区已关闭');
    assert.match(api.describeApiError(-352, 'x'), /风控/);
    assert.equal(api.describeApiError(-1, '0'), 'code -1');
    assert.equal(api.clampInt('-5', 100, 10000, 500), 100);
    assert.equal(api.clampInt('999999', 100, 10000, 500), 10000);
    assert.equal(api.clampInt('', 100, 10000, 500), 500);
});

// ---------------------------------------------------------------- 并发 / 限速

test('mapWithConcurrency 遵守并发上限且覆盖全部元素', async () => {
    const items = Array.from({ length: 10 }, (_, i) => i);
    let running = 0;
    let peak = 0;
    await api.mapWithConcurrency(items, 3, async () => {
        running++;
        peak = Math.max(peak, running);
        await new Promise(r => setTimeout(r, 10));
        running--;
    });
    assert.equal(peak, 3, '并发峰值应正好等于上限');
});

test('rateLimiter 保证全局最小请求间隔', async () => {
    api.rateLimiter.setInterval(50);
    const t0 = Date.now();
    try {
        await Promise.all([api.rateLimiter.acquire(), api.rateLimiter.acquire(), api.rateLimiter.acquire()]);
    } finally {
        api.rateLimiter.setInterval(0);
    }
    const elapsed = Date.now() - t0;
    assert.ok(elapsed >= 95, `3 次请求应至少隔开 100ms，实际 ${elapsed}ms`);
});

// ---------------------------------------------------------------- apiGet

const mainRoute = handler => ({ match: 'x/v2/reply/wbi/main', handler });

test('apiGet 识别 code:0 + data.v_voucher（不再抛 TypeError）', async () => {
    api.invalidateWbiKeys();
    env.setRoutes([NAV_ROUTE, mainRoute(() => ({ body: { code: 0, message: '0', data: { v_voucher: 'voucher_x' } } }))]);
    await assert.rejects(
        () => api.apiGet('/x/v2/reply/wbi/main', { oid: 1 }, { wbi: true }),
        e => e.name === 'ApiError' && e.code === -352 && /验证码/.test(e.message)
    );
});

test('apiGet 对 HTTP 412 不重试（熔断）', async () => {
    api.invalidateWbiKeys();
    env.setRoutes([NAV_ROUTE, mainRoute(() => ({ status: 412, body: {} }))]);
    await assert.rejects(() => api.apiGet('/x/v2/reply/wbi/main', { oid: 1 }, { wbi: true }));
    assert.equal(env.calls.filter(u => u.includes('reply/wbi/main')).length, 1);
});

test('apiGet 对 HTTP 500 重试 3 次后失败', async () => {
    api.invalidateWbiKeys();
    env.setRoutes([NAV_ROUTE, mainRoute(() => ({ status: 500, rawBody: true }))]);
    await assert.rejects(() => api.apiGet('/x/v2/reply/wbi/main', { oid: 1 }, { wbi: true }));
    assert.equal(env.calls.filter(u => u.includes('reply/wbi/main')).length, 3);
});

test('apiGet 遇 -403 刷新密钥并重试一次', async () => {
    api.invalidateWbiKeys();
    let n = 0;
    env.setRoutes([NAV_ROUTE, mainRoute(() => {
        n++;
        return n === 1
            ? { body: { code: -403, message: '访问权限不足' } }
            : { body: { code: 0, data: { cursor: cursor(null, true), replies: [] } } };
    })]);
    const data = await api.apiGet('/x/v2/reply/wbi/main', { oid: 1 }, { wbi: true });
    assert.equal(n, 2);
    assert.ok(data.cursor);
});

test('apiGet 对业务错误 -400 不重试', async () => {
    api.invalidateWbiKeys();
    env.setRoutes([NAV_ROUTE, mainRoute(() => ({ body: { code: -400, message: '请求错误' } }))]);
    await assert.rejects(() => api.apiGet('/x/v2/reply/wbi/main', { oid: 1 }, { wbi: true }), /请求错误/);
    assert.equal(env.calls.filter(u => u.includes('reply/wbi/main')).length, 1);
});

// ---------------------------------------------------------------- 抓取流程

test('两页抓取：置顶合并 + rpid 去重 + 顺序保持', async () => {
    api.reset();
    env.setRoutes([NAV_ROUTE, mainRoute(url => ({
        body: {
            code: 0,
            data: url.includes('OFF1')
                ? { cursor: cursor(null, true), replies: [makeReply(3)] }
                : {
                    cursor: cursor('OFF1', false),
                    replies: [makeReply(1), makeReply(2)],
                    top_replies: [makeReply(1)]   // 与 replies 重复，应被去重
                }
        }
    }))]);

    const r = await api.exportVideoComments('993635655530436', 'BV1xxxxxxxxx', 3, true, 0);
    assert.equal(r.completed, true);
    assert.equal(r.allComments.length, 3);
    assert.deepEqual(r.allComments.map(c => c.rpid), [1, 2, 3], '输出顺序应与接口顺序一致');
});

test('楼中楼按 data.page.count 翻页（首页不满 20 条也继续）', async () => {
    api.reset();
    env.setRoutes([
        NAV_ROUTE,
        mainRoute(() => ({ body: { code: 0, data: { cursor: cursor(null, true), replies: [makeReply(10, { rcount: 25 })] } } })),
        {
            match: 'x/v2/reply/reply',
            handler: url => {
                const pn = Number(new URL(url).searchParams.get('pn'));
                const size = pn === 1 ? 18 : 7;   // 第一页因折叠/删除不足一整页
                const replies = pn <= 2
                    ? Array.from({ length: size }, (_, i) => makeReply(1000 + pn * 100 + i))
                    : [];
                return { body: { code: 0, data: { page: { count: 25 }, replies } } };
            }
        }
    ]);

    const r = await api.exportVideoComments('993635655530436', 'BV1xxxxxxxxx', 3, true, 0);
    assert.equal(r.stats.sub, 25, '应抓满 25 条子评论');
    assert.deepEqual(r.allComments.map(c => c.rpid)[0], 10, '主评论应排在其楼中楼之前');
});

test('并发抓取楼中楼后仍保持「主评论 → 其楼中楼」顺序', async () => {
    api.reset();
    env.setRoutes([
        NAV_ROUTE,
        mainRoute(() => ({
            body: {
                code: 0,
                data: {
                    cursor: cursor(null, true),
                    replies: [makeReply(100, { rcount: 3 }), makeReply(200, { rcount: 3 })]
                }
            }
        })),
        {
            match: 'x/v2/reply/reply',
            handler: async url => {
                const root = new URL(url).searchParams.get('root');
                // 让先派发的楼层更慢，人为制造「完成顺序」与「输出顺序」不一致
                await new Promise(r => setTimeout(r, root === '100' ? 30 : 5));
                const base = root === '100' ? 101 : 201;
                return {
                    body: {
                        code: 0,
                        data: { page: { count: 3 }, replies: [makeReply(base), makeReply(base + 1), makeReply(base + 2)] }
                    }
                };
            }
        }
    ]);

    const r = await api.exportVideoComments('993635655530436', 'BV1xxxxxxxxx', 3, true, 0);
    assert.deepEqual(r.allComments.map(c => c.rpid), [100, 101, 102, 103, 200, 201, 202, 203]);
});

test('主评论数量上限在主评论粒度生效', async () => {
    api.reset();
    env.setRoutes([NAV_ROUTE, mainRoute(url => ({
        body: {
            code: 0,
            data: url.includes('OFF1')
                ? { cursor: cursor(null, true), replies: [makeReply(4), makeReply(5)] }
                : { cursor: cursor('OFF1', false), replies: [makeReply(1), makeReply(2), makeReply(3)] }
        }
    }))]);

    const r = await api.exportVideoComments('993635655530436', 'BV1xxxxxxxxx', 3, false, 3);
    assert.equal(r.stats.main, 3);
    assert.equal(r.completed, true);
    assert.equal(env.calls.filter(u => u.includes('reply/wbi/main')).length, 1, '达到上限后不应再翻页');
});

test('取消后返回已抓取的部分数据', async () => {
    api.reset();
    env.setRoutes([NAV_ROUTE, mainRoute(() => ({
        body: { code: 0, data: { cursor: cursor('OFF1', false), replies: [makeReply(1)] } }
    }))]);

    const promise = api.exportVideoComments('993635655530436', 'BV1xxxxxxxxx', 3, true, 0);
    setTimeout(() => api.setCancel(true), 5);
    const r = await promise;
    assert.equal(r.completed, false);
    assert.equal(r.allComments.length, 1);
});

test('AbortSignal 能中断在途请求而不是等 15s 超时', async () => {
    api.reset();
    env.setRoutes([NAV_ROUTE, mainRoute(() => new Promise(resolve => {
        const timer = setTimeout(() => resolve({ body: { code: 0, data: {} } }), 3000);
        if (timer.unref) timer.unref();
    }))]);
    const ac = new AbortController();
    const t0 = Date.now();
    const promise = api.exportVideoComments('1', 'BV1xxxxxxxxx', 3, true, 0, { signal: ac.signal });
    setTimeout(() => ac.abort(), 30);
    const r = await promise;
    assert.equal(r.completed, false);
    assert.ok(Date.now() - t0 < 1500, `中断耗时过长: ${Date.now() - t0}ms`);
});

test('楼中楼抓取失败会记录楼层且不影响主流程', async () => {
    api.reset();
    env.setRoutes([
        NAV_ROUTE,
        mainRoute(() => ({ body: { code: 0, data: { cursor: cursor(null, true), replies: [makeReply(7, { rcount: 5 })] } } })),
        { match: 'x/v2/reply/reply', handler: () => ({ body: { code: -352, message: '风控校验失败' } }) }
    ]);
    const r = await api.exportVideoComments('1', 'BV1xxxxxxxxx', 3, true, 0);
    assert.equal(r.stats.main, 1);
    assert.deepEqual(r.failedFloors, ['7']);
});

// ---------------------------------------------------------------- 批量导出

test('投稿列表 is_risk 时停止而不是静默截断', async () => {
    api.reset();
    env.setRoutes([NAV_ROUTE, {
        match: 'x/space/wbi/arc/search',
        handler: () => ({ body: { code: 0, data: { is_risk: true, list: { vlist: [] } } } })
    }]);
    const r = await api.exportUpComments('1', 2, 0, true, 0);
    assert.equal(r.allComments.length, 0);
});

test('投稿列表按 bvid 去重，且只抓一次', async () => {
    api.reset();
    env.setRoutes([
        NAV_ROUTE,
        {
            match: 'x/space/wbi/arc/search',
            handler: url => {
                const pn = Number(new URL(url).searchParams.get('pn'));
                return {
                    body: {
                        code: 0,
                        data: {
                            page: { count: 2 },
                            list: {
                                vlist: pn === 1
                                    ? [{ aid: 1, bvid: 'BV1xxxxxxxxx', title: 'a' }]
                                    : [{ aid: 1, bvid: 'BV1xxxxxxxxx', title: 'a' }, { aid: 2, bvid: 'BV17x411w7KC', title: 'b' }]
                            }
                        }
                    }
                };
            }
        },
        mainRoute(() => ({ body: { code: 0, data: { cursor: cursor(null, true), replies: [makeReply(1)] } } }))
    ]);

    const r = await api.exportUpComments('1', 3, 0, false, 1);
    assert.equal(r.allComments.length, 2, '两个不同视频各 1 条');
    assert.equal(env.calls.filter(u => u.includes('reply/wbi/main')).length, 2, '重复 bvid 不应重复抓取');
});

// ---------------------------------------------------------------- 全站多类型评论区支持

test('parseCommentTarget 支持视频、动态、图文、专栏、音频、番剧及显式 type:oid', () => {
    const listVid = api.parseCommentTarget('https://www.bilibili.com/list/watchlater?bvid=BV17x411w7KC');
    assert.equal(listVid.type, 1);
    assert.equal(listVid.oid, '170001');
    assert.equal(listVid.bvid, 'BV17x411w7KC');
    assert.equal(listVid.needsResolve, false);

    const cv = api.parseCommentTarget('https://www.bilibili.com/read/cv53918931/');
    assert.equal(cv.type, 12);
    assert.equal(cv.oid, '53918931');
    assert.equal(cv.targetId, 'cv53918931');
    assert.equal(cv.needsResolve, false);

    const cvMobile = api.parseCommentTarget('https://www.bilibili.com/read/mobile/53918931');
    assert.equal(cvMobile.type, 12);
    assert.equal(cvMobile.oid, '53918931');

    const au = api.parseCommentTarget('https://www.bilibili.com/audio/au123456');
    assert.equal(au.type, 14);
    assert.equal(au.oid, '123456');
    assert.equal(au.targetId, 'au123456');

    const tDyn = api.parseCommentTarget('https://t.bilibili.com/967717348014293017?tab=2');
    assert.equal(tDyn.dynamicId, '967717348014293017');
    assert.equal(tDyn.needsResolve, true);

    const opusDyn = api.parseCommentTarget('https://www.bilibili.com/opus/1270745157787975716');
    assert.equal(opusDyn.dynamicId, '1270745157787975716');
    assert.equal(opusDyn.needsResolve, true);

    const rawLongId = api.parseCommentTarget('967717348014293017');
    assert.equal(rawLongId.dynamicId, '967717348014293017');
    assert.equal(rawLongId.needsResolve, true);

    const bgmEp = api.parseCommentTarget('https://www.bilibili.com/bangumi/play/ep123456');
    assert.equal(bgmEp.epId, '123456');
    assert.equal(bgmEp.kind, 'bangumi');
    assert.equal(bgmEp.needsResolve, true);

    const bgmSs = api.parseCommentTarget('ss46086');
    assert.equal(bgmSs.seasonId, '46086');
    assert.equal(bgmSs.needsResolve, true);

    const explicit17 = api.parseCommentTarget('17:967717348014293017');
    assert.equal(explicit17.type, 17);
    assert.equal(explicit17.oid, '967717348014293017');
    assert.equal(explicit17.needsResolve, false);

    const explicit33 = api.parseCommentTarget('type=33, 888999');
    assert.equal(explicit33.type, 33);
    assert.equal(explicit33.oid, '888999');

    assert.equal(api.parseCommentTarget('0:123'), null);
    assert.equal(api.parseCommentTarget('BV1!!!!!!!!!'), null);
    assert.equal(api.parseCommentTarget(''), null);
});

test('resolveCommentTarget 能解析动态详情（type 17 / 11 / 1）与本地 __INITIAL_STATE__ 缓存', async () => {
    // 1) type=17 纯文本动态（19 位长 oid）
    env.setRoutes([{
        match: 'x/polymer/web-dynamic/v1/detail',
        handler: () => ({
            body: {
                code: 0,
                data: {
                    item: {
                        basic: { comment_type: 17, comment_id_str: '967717348014293017' },
                        modules: { module_dynamic: { major: { opus: { title: '动态标题测试' } } } }
                    }
                }
            }
        })
    }]);
    const r17 = await api.resolveCommentTarget(api.parseCommentTarget('https://t.bilibili.com/967717348014293017'));
    assert.equal(r17.type, 17);
    assert.equal(r17.oid, '967717348014293017');
    assert.equal(r17.title, '动态标题测试');
    assert.equal(r17.needsResolve, false);

    // 2) type=11 相簿/图文动态
    env.setRoutes([{
        match: 'x/polymer/web-dynamic/v1/detail',
        handler: () => ({
            body: { code: 0, data: { item: { basic: { comment_type: 11, comment_id_str: '326122895' } } } }
        })
    }]);
    const r11 = await api.resolveCommentTarget(api.parseCommentTarget('https://www.bilibili.com/opus/967717348014293017'));
    assert.equal(r11.type, 11);
    assert.equal(r11.oid, '326122895');

    // 3) type=1 视频动态（回算出 bvid）
    env.setRoutes([{
        match: 'x/polymer/web-dynamic/v1/detail',
        handler: () => ({
            body: { code: 0, data: { item: { basic: { comment_type: 1, comment_id_str: '170001' } } } }
        })
    }]);
    const r1 = await api.resolveCommentTarget(api.parseCommentTarget('dyn967717348014293017'));
    assert.equal(r1.type, 1);
    assert.equal(r1.oid, '170001');
    assert.equal(r1.bvid, 'BV17x411w7KC');

    // 4) __INITIAL_STATE__.detail 零请求快速路径
    env.setRoutes([]);
    const prevState = globalThis.window.__INITIAL_STATE__;
    globalThis.window.__INITIAL_STATE__ = {
        detail: {
            id_str: '1270745157787975716',
            basic: { comment_type: 12, comment_id_str: '53918931', title: '局部缓存专栏' }
        }
    };
    try {
        const fast = await api.resolveCommentTarget(api.parseCommentTarget('https://www.bilibili.com/opus/1270745157787975716'));
        assert.equal(fast.type, 12);
        assert.equal(fast.oid, '53918931');
        assert.equal(fast.title, '局部缓存专栏');
        assert.equal(env.calls.length, 0, '命中本地 __INITIAL_STATE__ 不应再发请求');
    } finally {
        if (prevState === undefined) delete globalThis.window.__INITIAL_STATE__;
        else globalThis.window.__INITIAL_STATE__ = prevState;
    }
});

test('resolveCommentTarget 能通过 pgc/view/web/season 解析番剧 ep 与 ss', async () => {
    env.setRoutes([{
        match: 'pgc/view/web/season',
        handler: () => ({
            body: {
                code: 0,
                result: {
                    title: '测试番剧',
                    episodes: [
                        { id: 1001, aid: 170001, bvid: 'BV17x411w7KC', long_title: '第一话' },
                        { id: 1002, aid: 993635655530436, bvid: 'BV1xxxxxxxxx', long_title: '第二话' }
                    ]
                }
            }
        })
    }]);

    const epRes = await api.resolveCommentTarget(api.parseCommentTarget('https://www.bilibili.com/bangumi/play/ep1002'));
    assert.equal(epRes.type, 1);
    assert.equal(epRes.oid, '993635655530436');
    assert.equal(epRes.bvid, 'BV1xxxxxxxxx');
    assert.equal(epRes.title, '第二话');

    const ssRes = await api.resolveCommentTarget(api.parseCommentTarget('https://www.bilibili.com/bangumi/play/ss46086'));
    assert.equal(ssRes.type, 1);
    assert.equal(ssRes.oid, '170001');
    assert.equal(ssRes.bvid, 'BV17x411w7KC');
});

test('exportVideoComments 透传自定义 type 并精确保留 19 位长 oid', async () => {
    api.reset();
    env.setRoutes([
        NAV_ROUTE,
        mainRoute(() => ({
            body: {
                code: 0,
                data: {
                    cursor: cursor(null, true),
                    replies: [makeReply(50, { oid: 967717348014293000, rcount: 1 })]
                }
            }
        })),
        {
            match: 'x/v2/reply/reply',
            handler: () => ({
                body: {
                    code: 0,
                    data: {
                        page: { count: 1 },
                        replies: [makeReply(51, { oid: 967717348014293000, parent: 50 })]
                    }
                }
            })
        }
    ]);

    const r = await api.exportVideoComments('967717348014293017', 'dyn_967717348014293017', 3, true, 0, { type: 17 });
    assert.equal(r.completed, true);
    assert.equal(r.allComments.length, 2);
    assert.equal(r.allComments[0].oid, '967717348014293017', '应保留精确 19 位 oid 字符串而非丢失精度的 Number');
    assert.equal(r.allComments[1].oid, '967717348014293017');

    const mainCall = env.calls.find(u => u.includes('x/v2/reply/wbi/main'));
    const subCall = env.calls.find(u => u.includes('x/v2/reply/reply'));
    assert.equal(new URL(mainCall).searchParams.get('type'), '17');
    assert.equal(new URL(mainCall).searchParams.get('oid'), '967717348014293017');
    assert.equal(new URL(subCall).searchParams.get('type'), '17');
    assert.equal(new URL(subCall).searchParams.get('oid'), '967717348014293017');
});

test('stripLocalePrefix 归一化 B 站多语言路径且不误伤相似路径', () => {
    for (const locale of ['zh-Hans', 'zh-Hant', 'en', 'ja', 'th', 'ar', 'pt', 'es', 'id', 'ms', 'ru', 'tr', 'vi']) {
        assert.equal(api.stripLocalePrefix(`/${locale}/video/BV1xxxxxxxxx`), '/video/BV1xxxxxxxxx');
        assert.equal(api.stripLocalePrefix(`/${locale}`), '/');
        assert.equal(api.stripLocalePrefix(`/${locale}/`), '/');
    }
    for (const p of ['/', '/video/BV1xxxxxxxxx', '/enough/video/1', '/ko/video/1', '/video/en/1']) {
        assert.equal(api.stripLocalePrefix(p), p);
    }
});

test('parseCommentTarget & parseMidInput 支持课程、漫画、小黑屋、列表 oid 与多语言路径', () => {
    const cheeseEp = api.parseCommentTarget('https://www.bilibili.com/cheese/play/ep848');
    assert.equal(cheeseEp.type, 33);
    assert.equal(cheeseEp.oid, '848');
    assert.equal(cheeseEp.kind, 'cheese');
    assert.equal(cheeseEp.needsResolve, false);

    const cheeseSs = api.parseCommentTarget('https://www.bilibili.com/cheese/play/ss66');
    assert.equal(cheeseSs.type, 33);
    assert.equal(cheeseSs.cheeseSeasonId, '66');
    assert.equal(cheeseSs.kind, 'cheese');
    assert.equal(cheeseSs.needsResolve, true);

    const mangaUrl = api.parseCommentTarget('https://manga.bilibili.com/detail/mc24742');
    assert.equal(mangaUrl.type, 22);
    assert.equal(mangaUrl.oid, '24742');
    assert.equal(mangaUrl.targetId, 'mc24742');
    assert.equal(mangaUrl.needsResolve, false);

    const mangaI18n = api.parseCommentTarget('https://manga.bilibili.com/zh-Hant/detail/mc24742');
    assert.equal(mangaI18n.type, 22);
    assert.equal(mangaI18n.oid, '24742');

    const mangaShort = api.parseCommentTarget('mc24742');
    assert.equal(mangaShort.type, 22);
    assert.equal(mangaShort.oid, '24742');

    const blackroom = api.parseCommentTarget('https://www.bilibili.com/blackroom/ban/262773');
    assert.equal(blackroom.type, 6);
    assert.equal(blackroom.oid, '262773');
    assert.equal(blackroom.kind, 'blackroom');
    assert.equal(blackroom.needsResolve, false);

    const listOid = api.parseCommentTarget('https://www.bilibili.com/zh-Hans/list/8047632?oid=170001');
    assert.equal(listOid.type, 1);
    assert.equal(listOid.oid, '170001');
    assert.equal(listOid.bvid, 'BV17x411w7KC');

    const i18nVideo = api.parseCommentTarget('https://www.bilibili.com/en/video/BV17x411w7KC');
    assert.equal(i18nVideo.type, 1);
    assert.equal(i18nVideo.bvid, 'BV17x411w7KC');

    const i18nBgm = api.parseCommentTarget('https://www.bilibili.com/ja/bangumi/play/ss29325');
    assert.equal(i18nBgm.seasonId, '29325');
    assert.equal(i18nBgm.kind, 'bangumi');

    assert.equal(api.parseMidInput('https://space.bilibili.com/zh-Hans/8047632'), '8047632');
    assert.equal(api.parseMidInput('https://space.bilibili.com/ar/8047632/dynamic'), '8047632');
});

test('resolveCommentTarget 能通过 pugv/view/web/season 解析课程 ss 为 type=33 分集 oid', async () => {
    env.setRoutes([{
        match: 'pugv/view/web/season',
        handler: () => ({
            body: {
                code: 0,
                data: {
                    season_id: 66,
                    title: '高等数学上',
                    episodes: [{ id: 848, aid: 79970927, title: '课时01' }]
                }
            }
        })
    }]);

    const res = await api.resolveCommentTarget(api.parseCommentTarget('https://www.bilibili.com/cheese/play/ss66'));
    assert.equal(res.type, 33);
    assert.equal(res.oid, '848');
    assert.equal(res.targetId, 'cheese_ep848');
    assert.equal(res.title, '高等数学上');
    assert.equal(res.needsResolve, false);
});

test('readPerformanceReplyTargets 从资源加载记录提取并去重最新评论区参数', () => {
    const origPerf = globalThis.performance;
    globalThis.performance = {
        getEntriesByType: (kind) => kind === 'resource' ? [
            { name: 'https://api.bilibili.com/x/web-interface/nav' },
            { name: 'https://api.bilibili.com/x/v2/reply?jsonp=jsonp&type=6&oid=262773&pn=1' },
            { name: 'https://api.bilibili.com/x/v2/reply/subject/interaction-status?oid=97570&type=4' },
            { name: 'https://api.bilibili.com/x/v2/reply/wbi/main?oid=97570&type=4&mode=3' }
        ] : []
    };
    try {
        const targets = api.readPerformanceReplyTargets();
        assert.deepEqual(targets, [
            { type: 4, oid: '97570' },
            { type: 6, oid: '262773' }
        ]);
    } finally {
        globalThis.performance = origPerf;
    }
});

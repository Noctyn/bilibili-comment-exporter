// ==========================================
// 8. Orchestrators & Handlers
// ==========================================
let isExporting = false;
let shouldCancel = false;
let exportStartTime = 0;
const LOG_MAX_LINES = 200;
const LOG_FLUSH_MS = 120;          // 日志合批刷新间隔
const SUB_FETCH_CONCURRENCY = 3;    // 楼中楼并发的楼层数（实际 QPS 仍由令牌桶控制）
const CSV_CHUNK_ROWS = 2000;        // CSV 分块大小，避免一次性拼出超大字符串

let currentExportedComments = [];
let currentFilename = "";
let exportController = null;   // 当前导出的 AbortController

// Throttled progress DOM update (max once per 400ms)
let lastProgressUpdate = 0;
function throttledProgressUpdate(stats, expected, force = false) {
    const now = Date.now();
    if (!force && now - lastProgressUpdate < 400) return;
    lastProgressUpdate = now;

    const fetched = stats.main + stats.sub;
    const mainEl = document.getElementById('stats-main');
    const subEl = document.getElementById('stats-sub');
    const speedEl = document.getElementById('progress-speed');
    const barEl = document.getElementById('progress-bar-fill');
    const pctEl = document.getElementById('progress-percent');

    if (mainEl) mainEl.innerText = stats.main;
    if (subEl) subEl.innerText = stats.sub;

    // expected 为 0 表示没有可靠分母（例如不抓楼中楼，而 all_count 含子评论），
    // 此时不显示百分比，避免进度条永远到不了 100% 的误导
    if (expected > 0) {
        const pct = Math.min(99, Math.round((fetched / expected) * 100));
        if (speedEl) speedEl.innerText = `已抓取 ${fetched} / 约 ${expected} 条`;
        if (pctEl) pctEl.innerText = `${pct}%`;
        if (barEl) {
            barEl.classList.remove('indeterminate');
            barEl.style.width = `${pct}%`;
        }
    } else {
        if (speedEl) speedEl.innerText = `已抓取 ${fetched} 条`;
        if (pctEl) pctEl.innerText = '—';
        if (barEl) barEl.classList.add('indeterminate');
    }
}

// 日志合批：抓取高峰期可能每秒几十条，逐条改动 DOM 会触发大量重排
let logBuffer = [];
let logFlushTimer = null;

function log(msg, type = 'info') {
    const timeStr = new Date().toTimeString().split(' ')[0];
    logBuffer.push({ text: `[${timeStr}] ${msg}`, type });
    if (logFlushTimer) return;
    logFlushTimer = setTimeout(flushLogBuffer, LOG_FLUSH_MS);
}

function flushLogBuffer() {
    logFlushTimer = null;
    if (logBuffer.length === 0) return;
    const pending = logBuffer;
    logBuffer = [];

    const consoleDiv = document.getElementById('console-log');
    if (!consoleDiv) return;   // 面板已关闭，丢弃这批日志

    try {
        // 用户正往上翻看历史日志时不要强制拉到底部
        const clientHeight = consoleDiv.clientHeight || 0;
        const nearBottom = (consoleDiv.scrollHeight - consoleDiv.scrollTop - clientHeight) < 40;

        const frag = document.createDocumentFragment();
        for (const item of pending) {
            const line = document.createElement('div');
            line.className = `log-line ${item.type}`;
            line.innerText = item.text;
            frag.appendChild(line);
        }
        consoleDiv.appendChild(frag);

        while (consoleDiv.children.length > LOG_MAX_LINES) {
            consoleDiv.removeChild(consoleDiv.firstChild);
        }
        if (nearBottom) consoleDiv.scrollTop = consoleDiv.scrollHeight;
    } catch (e) {
        // 页面切换导致节点失效时忽略，日志问题不应影响导出
    }
}

// 错误码语义映射（依据 bilibili-API-collect 文档 comment/list.md 与 misc/sign/wbi.md）
function describeApiError(code, message) {
    switch (code) {
        case 12002: return '该评论区已关闭';
        case 12009: return '评论区 type 参数不合法';
        case -101: return '账号未登录';
        case -352: return '触发 B 站风控 (-352)，请稍后再试或增大请求间隔';
        case -403: return 'Wbi 签名校验失败 (-403)';
        case -404: return '目标不存在或已被删除 (-404)';
        case -412: return '请求被拦截 (-412)，触发风控，请稍后再试';
        default: return (message && message !== '0') ? message : `code ${code}`;
    }
}

function createEmptyStats() {
    return {
        main: 0,
        sub: 0,
        ip: {},
        level: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
        sex: { '男': 0, '女': 0, '保密': 0 }
    };
}

function mapReplyItem(item, targetId, targetOid = null) {
    let picURLs = '';
    if (item.content && item.content.pictures) {
        picURLs = item.content.pictures.map(p => p.img_src).join(';') + (item.content.pictures.length > 0 ? ';' : '');
    }

    let location = '';
    if (item.reply_control && item.reply_control.location) {
        location = item.reply_control.location.replace('IP属地：', '');
    }

    const safeOid = item.oid_str
        || (targetOid !== undefined && targetOid !== null ? String(targetOid) : item.oid);

    return {
        bvid: targetId,
        upname: item.member ? item.member.uname : '',
        sex: item.member ? item.member.sex : '保密',
        content: item.content ? item.content.message : '',
        pictures: picURLs,
        rpid: item.rpid,
        oid: safeOid,
        mid: item.mid,
        parent: item.parent || 0,
        fans_grade: item.fansgrade || 0,
        ctime: item.ctime,
        like: item.like || 0,
        level: (item.member && item.member.level_info) ? item.member.level_info.current_level : 0,
        location: location
    };
}

function updateStats(stats, cmt) {
    const loc = cmt.location || '未知';
    stats.ip[loc] = (stats.ip[loc] || 0) + 1;

    const lvl = cmt.level;
    if (lvl !== undefined && lvl >= 1 && lvl <= 6) {
        stats.level[lvl]++;
    }

    const sex = cmt.sex || '保密';
    if (stats.sex[sex] !== undefined) {
        stats.sex[sex]++;
    } else {
        stats.sex['保密']++;
    }
}

/** 把单次视频导出的统计数据合并进批量统计 */
function mergeStats(target, source) {
    target.main += source.main;
    target.sub += source.sub;
    for (const loc in source.ip) {
        target.ip[loc] = (target.ip[loc] || 0) + source.ip[loc];
    }
    for (let lvl = 1; lvl <= 6; lvl++) {
        target.level[lvl] += source.level[lvl];
    }
    for (const s in source.sex) {
        target.sex[s] += source.sex[s];
    }
}

function setProgressTitle(text) {
    const el = document.getElementById('progress-title');
    if (el) el.innerText = text;
}

async function exportVideoComments(oid, targetId, mode, includeSub, limit, options = {}) {
    const signal = options.signal || null;
    const commentType = Number(options.type) || 1;
    const oidStr = String(oid);
    const typeLabel = getCommentTypeLabel(commentType);
    const allComments = [];
    const rpidMap = new Set();     // rpid 本身是数字，用 Set<number> 省掉每条两次字符串转换
    const stats = createEmptyStats();
    const failedFloors = [];       // 子评论未完整抓取的楼层 rpid

    const cancelled = () => shouldCancel || !!(signal && signal.aborted);

    /**
     * 抓取单个楼层的全部子评论。楼层内部严格按页顺序，
     * 楼层之间由 mapWithConcurrency 并行，请求间隔交给全局令牌桶。
     */
    const collectSubComments = async (floor) => {
        const out = [];
        if (!includeSub || !(floor.rcount > 0)) return out;

        // 主评论接口已内联返回全部子评论时直接复用，省一次请求
        const preview = Array.isArray(floor.replies) ? floor.replies : [];
        if (preview.length > 0 && preview.length >= floor.rcount) return preview;

        let subPage = 1;
        let totalPages = 0;   // 0 表示未知，回退到「满页」判断

        while (!cancelled()) {
            if (subPage === 1 || subPage % 5 === 0) {
                log(`  正在抓取主评论 ${floor.rpid} 的子评论第 ${subPage} 页...`, 'info');
            }

            let data;
            try {
                data = await fetchSubCommentsPage(oidStr, floor.rpid, subPage, signal, commentType);
            } catch (e) {
                if (isAbortError(e) || cancelled()) break;
                failedFloors.push(String(floor.rpid));
                log(`  主评论 ${floor.rpid} 的子评论第 ${subPage} 页抓取失败：${e.message}`, 'error');
                break;
            }

            const subs = Array.isArray(data.replies) ? data.replies : [];
            if (subs.length === 0) break;
            for (const sub of subs) out.push(sub);

            // 文档：data.page.count 为二级评论总数，用它算总页数比「返回不足 20 条」更可靠
            if (!totalPages) {
                const count = data.page && data.page.count;
                if (count > 0) totalPages = Math.ceil(count / 20);
            }
            if (totalPages) {
                if (subPage >= totalPages) break;
            } else if (subs.length < 20) {
                break;
            }
            subPage++;
        }
        return out;
    };

    const pushComment = (item, isSub) => {
        const rpid = Number(item.rpid);
        if (!rpid || rpidMap.has(rpid)) return false;
        rpidMap.add(rpid);
        const mapped = mapReplyItem(item, targetId, oidStr);
        allComments.push(mapped);
        if (isSub) stats.sub++; else stats.main++;
        updateStats(stats, mapped);
        return true;
    };

    let paginationStr = '';
    let round = 0;
    let expected = 0;
    let mainCountFetched = 0;
    let maxTryCount = 0;
    let completed = false;

    while (!cancelled()) {
        round++;
        log(`正在抓取${typeLabel} ${targetId} 的主评论第 ${round} 页...`, 'info');

        let page;
        try {
            page = await fetchCommentsPage(oidStr, mode, paginationStr, signal, commentType);
        } catch (e) {
            if (isAbortError(e) || cancelled()) break;
            log(`请求第 ${round} 页主评论失败：${e.message}`, 'error');
            break;
        }

        if (round === 1) {
            // all_count 含子评论：只有抓取楼中楼时才是有效的进度分母，
            // 否则强行使用会让进度条永远停在某个百分比
            if (includeSub) {
                expected = page.cursor.all_count || 0;
                log(`该${typeLabel}评论区约 ${expected} 条（含楼中楼）。`, 'info');
            } else {
                log('未勾选楼中楼：接口只提供含子评论的总数，进度以已抓取条数显示。', 'info');
            }
            throttledProgressUpdate(stats, expected, true);
        }

        const replies = Array.isArray(page.replies) ? page.replies : [];
        let currentReplies = replies.slice();

        if (round === 1) {
            // 置顶评论可能出现在 top_replies（数组）或 top.admin/upper/vote 中，合并后由 rpid 去重兜底
            const pinned = [];
            if (Array.isArray(page.top_replies)) {
                for (const item of page.top_replies) pinned.push(item);
            }
            const top = page.top;
            if (top) {
                ['admin', 'upper', 'vote'].forEach(key => {
                    if (top[key] && top[key].rpid) pinned.push(top[key]);
                });
            }
            if (pinned.length > 0) currentReplies = pinned.concat(currentReplies);
        }

        if (currentReplies.length === 0) {
            log('本页未获取到评论，抓取结束。', 'info');
            completed = true;
            break;
        }

        const cursor = page.cursor || {};
        paginationStr = cursor.pagination_reply ? cursor.pagination_reply.next_offset : '';

        let hasNewComments = false;
        let limitReached = false;

        // 1) 按顺序挑出本页要处理的主评论：页内去重 + 按剩余额度裁剪
        const pageSeen = new Set();
        const tasks = [];
        for (const reply of currentReplies) {
            const rpid = Number(reply.rpid);
            if (!rpid || rpidMap.has(rpid) || pageSeen.has(rpid)) continue;
            if (limit && (mainCountFetched + tasks.length) >= limit) {
                limitReached = true;
                break;
            }
            pageSeen.add(rpid);
            tasks.push({ reply: reply, subs: [] });
        }
        if (limit && (mainCountFetched + tasks.length) >= limit) limitReached = true;

        // 2) 并行抓取本页各楼层的楼中楼（并发数固定，实际速率由令牌桶控制）
        if (tasks.length > 0) {
            await mapWithConcurrency(tasks, SUB_FETCH_CONCURRENCY, async (task) => {
                task.subs = await collectSubComments(task.reply);
            }, signal);
        }

        // 3) 按楼层顺序合并，保证 CSV 中「主评论 → 其楼中楼」始终相邻。
        //    此时数据已在内存里，不需要再看取消标记，已抓到的不要浪费。
        for (const task of tasks) {
            if (!pushComment(task.reply, false)) continue;
            hasNewComments = true;
            for (const sub of task.subs) pushComment(sub, true);
            mainCountFetched++;
        }

        if (limitReached) {
            log(`已达到设定的主评论获取上限 (${limit} 条)，准备保存数据。`, 'success');
            completed = true;
            break;
        }
        if (cancelled()) break;

        if (!hasNewComments) {
            maxTryCount++;
            log(`本页获取到的全部评论皆为重复数据 (第 ${maxTryCount} 次)...`, 'warn');
            if (maxTryCount >= 5) {
                log('连续 5 次获取到重复数据，停止抓取，防止陷入死循环。', 'warn');
                break;
            }
        } else {
            maxTryCount = 0;
        }

        throttledProgressUpdate(stats, expected);

        if (!paginationStr || cursor.is_end) {
            log('已到达主评论底部。', 'success');
            completed = true;
            break;
        }
    }

    if (!completed && cancelled()) {
        log(`导出已中断：已抓取 ${stats.main} 条主评论 / ${stats.sub} 条楼中楼。`, 'warn');
    }
    if (failedFloors.length > 0) {
        log(`有 ${failedFloors.length} 个楼层的子评论未完整抓取（rpid: ${failedFloors.slice(0, 5).join(', ')}${failedFloors.length > 5 ? ' ...' : ''}）。`, 'warn');
    }

    return { allComments, stats, completed, failedFloors };
}

async function exportUpComments(mid, upPages, skipPages, includeSub, limitPerVideo, options = {}) {
    const signal = options.signal || null;
    const cancelled = () => shouldCancel || !!(signal && signal.aborted);

    const videos = [];
    const seenBvid = new Set();   // 翻页期间 UP 发新稿会导致偏移重复，按 bvid 去重
    const orderSelect = document.querySelector('input[name="up-order"]:checked');
    const order = orderSelect ? orderSelect.value : 'pubdate';

    const startPage = skipPages + 1;
    const endPage = skipPages + upPages;
    let totalVideoCount = 0;

    for (let pageNum = startPage; pageNum <= endPage; pageNum++) {
        if (cancelled()) break;
        log(`正在抓取 UP主 投稿列表第 ${pageNum} 页...`, 'info');

        let data;
        try {
            data = await fetchUpVideosPage(mid, pageNum, order, signal);
        } catch (e) {
            if (isAbortError(e) || cancelled()) break;
            log(`请求投稿列表第 ${pageNum} 页失败：${e.message}`, 'error');
            break;
        }

        // 文档：data.is_risk / gaia_res_type 表示被风控，此时 vlist 为空，
        // 不能当成「没有更多稿件」而静默截断
        if (data.is_risk) {
            log('投稿列表触发风控 (is_risk)，已停止翻页，请稍后再试或降低请求频率。', 'error');
            break;
        }

        const vlist = (data.list && Array.isArray(data.list.vlist)) ? data.list.vlist : [];
        if (vlist.length === 0) {
            log('没有更多视频了。', 'info');
            break;
        }

        let added = 0;
        for (const video of vlist) {
            if (!video || !video.bvid || seenBvid.has(video.bvid)) continue;
            seenBvid.add(video.bvid);
            videos.push(video);
            added++;
        }
        log(`第 ${pageNum} 页解析到 ${added} 个新视频。`, 'info');

        if (data.page && data.page.count) totalVideoCount = data.page.count;
        if (totalVideoCount && videos.length >= totalVideoCount) {
            log('已抓取全部投稿视频。', 'success');
            break;
        }
    }

    log(`共成功获取到 ${videos.length} 个视频。准备启动批量导出评论...`, 'success');

    const allComments = [];
    const stats = createEmptyStats();
    const totalVideos = videos.length;

    for (let i = 0; i < totalVideos; i++) {
        if (cancelled()) break;
        const video = videos[i];
        log('========================================', 'info');
        log(`[视频 ${i + 1}/${totalVideos}] 正在导出: ${video.title} (BVID: ${video.bvid})`, 'info');
        setProgressTitle(`UP 主批量导出中 · 第 ${i + 1}/${totalVideos} 个视频`);

        try {
            const result = await exportVideoComments(
                String(video.aid),
                video.bvid,
                3, // 投稿列表按热度排序抓评论
                includeSub,
                limitPerVideo,
                { signal }
            );

            // 逐个 push：直接 push(...arr) 在评论数上万时会触发 V8 参数上限（RangeError）
            for (const cmt of result.allComments) allComments.push(cmt);
            mergeStats(stats, result.stats);

        } catch (e) {
            if (isAbortError(e) || cancelled()) break;
            log(`视频 ${video.bvid} 导出失败：${e.message}`, 'error');
        }
    }

    return { allComments, stats, completed: !cancelled() };
}

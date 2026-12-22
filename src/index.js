// ==========================================
// 11. Initializer & URL Watcher
// ==========================================
function init() {
    if (document.getElementById('bili-cmt-panel')) return;

    // 脚本在 document-end 就跑了，这时 B 站自己的 Vue 还在挂载组件。
    // 我们这一步要往 <head> 塞样式、往 <body> 塞面板，DOM 量不小，
    // 优先等 load 之后再动手；若页面因慢速子资源（如 manga.bilibili.com）长期停在 interactive，
    // 则在 3 秒后兜底初始化（入口注入仍受 isHostHydrating 硬门禁保护）。
    if (document.readyState !== 'complete') {
        if (!init.__waitingLoad) {
            init.__waitingLoad = true;
            const runInit = () => {
                init.__readyBypass = true;
                init();
            };
            window.addEventListener('load', runInit, { once: true });
            const initFallbackTimer = setTimeout(runInit, 3000);
            if (initFallbackTimer && typeof initFallbackTimer.unref === 'function') {
                initFallbackTimer.unref();
            }
        }
        if (!init.__readyBypass) return;
    }

    const style = document.createElement('style');
    style.id = 'bili-cmt-styles';
    style.textContent = CSS_STYLES;
    document.head.appendChild(style);

    buildToastContainer();
    buildPanel();
    watchThemeChanges();
    // 不再观察整个 document.body：那会在 B 站每次渲染时把我们自己的代码
    // 塞进同一个微任务队列，既是性能负担，也给了打断 Vue 渲染的机会。
    // 入口补枪改由看门狗（见 startEntryWatchdog）与评论区扫描器完成。

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            const panel = document.getElementById('bili-cmt-panel');
            if (panel && panel.classList.contains('bili-cmt-open')) {
                togglePanel(false);
            }
        }
    });

    // 页面加载初期也要盯住（工具栏异步渲染），30 秒还没成功就放弃，
    // 交给看门狗按固定间隔补枪，不依赖页面是否继续产生 DOM 变动
    startEntryWatchdog();
    startCommentScanner();

    handleUrlChange();
}

function watchUrlChanges() {
    const notify = () => {
        try { handleUrlChange(); } catch (e) { /* 不得让脚本异常传播进宿主页面的路由调用 */ }
    };

    // 只有真的换了地址才摘节点：B 站会频繁 replaceState 更新 player 状态，
    // 那种调用不该把按钮摘来摘去
    const willNavigate = (args) => {
        const url = args[2];
        if (typeof url !== 'string' || !url) return false;
        try {
            const next = new URL(url, window.location.href);
            return next.pathname !== window.location.pathname || next.search !== window.location.search;
        } catch (e) {
            return false;
        }
    };
    const detachBeforeRoute = () => {
        try { removeEntry(); } catch (e) { /* 忽略 */ }
        // 新页面的容器是重新渲染出来的，旧的稳定窗口必须作废
        resetEntryState();
    };

    const origPushState = history.pushState;
    const origReplaceState = history.replaceState;
    history.pushState = function (...args) {
        // 必须在 B 站路由真正执行之前摘掉：否则旧组件卸载时会撞到我们的节点而抛错
        if (willNavigate(args)) detachBeforeRoute();
        const ret = origPushState.apply(this, args);
        notify();
        return ret;
    };
    history.replaceState = function (...args) {
        if (willNavigate(args)) detachBeforeRoute();
        const ret = origReplaceState.apply(this, args);
        notify();
        return ret;
    };
    window.addEventListener('popstate', () => {
        detachBeforeRoute();
        notify();
    });
}

init();
watchUrlChanges();

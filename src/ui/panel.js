// ==========================================
// 10. UI Generation & Control
// ==========================================
const SCRIPT_VERSION = '0.7.0';
const ENTRY_BTN_ID = 'bili-cmt-entry';
const SETTINGS_KEY = 'biliCmtExporter.settings.v1';

const ENTRY_ICON_SVG = '<svg viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" d="M7.75 4.5H20.25A4.75 4.75 0 0 1 25 9.25V14.25A4.75 4.75 0 0 1 20.25 19H10.4L5.35 23.55C4.72 24.12 3.75 23.67 3.75 22.82V9.25A4.75 4.75 0 0 1 7.75 4.5ZM13.1 8.5h1.8v4.4l2.5-2.5 1.3 1.3-4.7 4.7-4.7-4.7 1.3-1.3 2.5 2.5V8.5Z"></path></svg>';
const SIDE_ENTRY_ICON_SVG = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M7.25 4.25H16.75A4 4 0 0 1 20.75 8.25V13.25A4 4 0 0 1 16.75 17.25H9.6L5.15 20.4C4.35 20.95 3.25 20.38 3.25 19.4V8.25A4 4 0 0 1 7.25 4.25Z"></path><line x1="12" y1="7.75" x2="12" y2="13.25"></line><polyline points="9.5 11.1 12 13.6 14.5 11.1"></polyline></svg>';
const CLOSE_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg>';
const DOWNLOAD_ICON_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>';

function toast(message, type = 'info', duration = 3200) {
    const box = document.getElementById('bili-cmt-toast-container');
    if (!box) return;
    const icons = {
        success: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>',
        error: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><circle cx="12" cy="12" r="9"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>',
        info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><circle cx="12" cy="12" r="9"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>'
    };
    const el = document.createElement('div');
    el.className = 'bili-cmt-toast ' + type;
    el.innerHTML = (icons[type] || icons.info) + '<span></span>';
    el.querySelector('span').textContent = message;
    box.appendChild(el);
    while (box.children.length > 4) {
        box.removeChild(box.firstChild);
    }
    let dismissed = false;
    const dismiss = () => {
        if (dismissed) return;
        dismissed = true;
        el.classList.add('out');
        setTimeout(() => el.remove(), 220);
    };
    el.addEventListener('click', dismiss);
    setTimeout(dismiss, duration);
}

function syncInputActions() {
    const ctx = getPageContext();
    const bvidEl = document.getElementById('video-bvid');
    const midEl = document.getElementById('up-mid');

    const pairs = [
        { input: bvidEl, current: ctx.display || ctx.bvid, quickId: 'bili-cmt-fill-bvid' },
        { input: midEl, current: ctx.mid, quickId: 'bili-cmt-fill-mid' }
    ];
    pairs.forEach(({ input, current, quickId }) => {
        if (!input) return;
        const wrap = input.closest ? input.closest('.bili-cmt-input-wrap') : null;
        if (wrap && wrap.classList) {
            wrap.classList.toggle('has-value', Boolean(input.value && input.value.trim()));
        }
        const quickBtn = document.getElementById(quickId);
        if (quickBtn) {
            const showQuick = Boolean(current && input.value.trim() !== current);
            quickBtn.hidden = !showQuick;
        }
    });

    const pillEl = document.getElementById('bili-cmt-target-pill');
    if (pillEl && bvidEl) {
        const val = (bvidEl.value || '').trim();
        const parsed = val ? parseCommentTarget(val) : null;
        if (!parsed) {
            pillEl.hidden = true;
            pillEl.textContent = '';
        } else {
            let label = parsed.kind === 'bangumi' ? '番剧' : getCommentTypeLabel(parsed.type);
            if (!parsed.type && parsed.kind === 'dynamic') label = '动态';
            pillEl.textContent = label;
            pillEl.hidden = false;
        }
    }
}

function flagInvalid(inputEl, message) {
    toast(message, 'error');
    if (inputEl) {
        inputEl.classList.remove('bili-cmt-shake');
        void inputEl.offsetWidth;
        inputEl.classList.add('bili-cmt-shake');
        setTimeout(() => inputEl.classList.remove('bili-cmt-shake'), 480);
        inputEl.focus();
    }
}

// ---------- 暗色模式同步 ----------
function isPageDark() {
    const html = document.documentElement;
    const body = document.body;
    return !!(
        (body && (
            body.classList.contains('dark') ||
            body.classList.contains('integrated-dark') ||
            body.classList.contains('bili-dark') ||
            body.classList.contains('bili_dark')
        )) ||
        (html && (
            html.classList.contains('dark') ||
            html.classList.contains('bili-dark') ||
            html.classList.contains('bili_dark') ||
            (typeof html.getAttribute === 'function' && html.getAttribute('data-dark') === 'true')
        )) ||
        document.querySelector('.bili-dark')
    );
}

function syncDarkTheme() {
    const dark = isPageDark();
    const targets = [
        document.getElementById('bili-cmt-panel'),
        document.getElementById('bili-cmt-toast-container'),
        document.getElementById(ENTRY_BTN_ID)
    ];
    targets.forEach(el => {
        if (el) el.classList.toggle('bili-cmt-dark', dark);
    });
    for (const cbtn of getAllCommentEntryButtons()) {
        const isShadow = cbtn.classList && String(cbtn.className).includes('bce-comment-entry');
        cbtn.classList.toggle(isShadow ? 'bce-dark' : 'bili-cmt-dark', dark);
    }
}

function watchThemeChanges() {
    const observer = new MutationObserver(() => {
        try { syncDarkTheme(); } catch (e) { /* 忽略 */ }
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-dark'] });
    if (document.body) {
        observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }
}

// ---------- 设置持久化 ----------
function loadSavedSettings() {
    try {
        return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') || {};
    } catch (e) {
        return {};
    }
}

function setRadio(name, value) {
    const el = document.querySelector('input[name="' + name + '"][value="' + value + '"]');
    if (el) el.checked = true;
}

function persistSettings() {
    const orderEl = document.querySelector('input[name="video-order"]:checked');
    const upOrderEl = document.querySelector('input[name="up-order"]:checked');
    const data = {
        videoOrder: orderEl ? orderEl.value : '3',
        includeSub: document.getElementById('video-subcomments').checked,
        videoDelay: document.getElementById('video-delay').value,
        upOrder: upOrderEl ? upOrderEl.value : 'pubdate',
        upPages: document.getElementById('up-pages').value,
        upSkip: document.getElementById('up-skip').value,
        upIncludeSub: document.getElementById('up-subcomments').checked,
        upDelay: document.getElementById('up-delay').value
    };
    try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(data));
    } catch (e) { /* localStorage 不可用时静默降级 */ }
}

function restoreSettings() {
    const s = loadSavedSettings();
    if (s.videoOrder) setRadio('video-order', String(s.videoOrder));
    if (typeof s.includeSub === 'boolean') document.getElementById('video-subcomments').checked = s.includeSub;
    if (s.videoDelay) document.getElementById('video-delay').value = s.videoDelay;
    if (s.upOrder) setRadio('up-order', String(s.upOrder));
    if (s.upPages) document.getElementById('up-pages').value = s.upPages;
    if (s.upSkip !== undefined && s.upSkip !== null && s.upSkip !== '') document.getElementById('up-skip').value = s.upSkip;
    if (typeof s.upIncludeSub === 'boolean') document.getElementById('up-subcomments').checked = s.upIncludeSub;
    if (s.upDelay) document.getElementById('up-delay').value = s.upDelay;
}

// ---------- 面板视图切换 ----------
function setView(view) {
    const body = document.getElementById('bili-cmt-body');
    const progress = document.getElementById('bili-cmt-progress-panel');
    const dashboard = document.getElementById('bili-cmt-dashboard');
    if (!body) return;
    body.classList.toggle('bili-cmt-mode-progress', view === 'progress');
    body.classList.toggle('bili-cmt-mode-dashboard', view === 'dashboard');
    if (progress) progress.style.display = view === 'progress' ? 'flex' : 'none';
    if (dashboard) dashboard.style.display = view === 'dashboard' ? 'flex' : 'none';
}

function startProgressUI(title) {
    setView('progress');
    const titleEl = document.getElementById('progress-title');
    if (titleEl) titleEl.innerText = title;
    const bar = document.getElementById('progress-bar-fill');
    if (bar) {
        bar.classList.remove('indeterminate');
        bar.style.width = '0%';
    }
    const pct = document.getElementById('progress-percent');
    if (pct) pct.innerText = '0%';
    const speedEl = document.getElementById('progress-speed');
    if (speedEl) speedEl.innerText = '已抓取 0 条';
    const mainEl = document.getElementById('stats-main');
    const subEl = document.getElementById('stats-sub');
    if (mainEl) mainEl.innerText = '0';
    if (subEl) subEl.innerText = '0';
    const logBox = document.getElementById('console-log');
    if (logBox) logBox.innerHTML = '';
    const cancelBtn = document.getElementById('progress-cancel-btn');
    if (cancelBtn) {
        cancelBtn.disabled = false;
        cancelBtn.innerText = '取消导出';
    }
    logBuffer = [];
    lastProgressUpdate = 0;
    log('准备就绪，开始导出...', 'info');
}

function togglePanel(open) {
    const panel = document.getElementById('bili-cmt-panel');
    if (!panel) return;
    const willOpen = typeof open === 'boolean' ? open : !panel.classList.contains('bili-cmt-open');
    if (willOpen) {
        syncDarkTheme();
        restoreSettings();
        handleUrlChange();
        syncInputActions();
        if (isExporting) setView('progress');
    }
    panel.classList.toggle('bili-cmt-open', willOpen);
}

function switchTab(tabName) {
    const tabs = document.querySelectorAll('.bili-cmt-tab');
    const contents = document.querySelectorAll('.bili-cmt-tab-content');
    tabs.forEach(t => {
        const active = t.getAttribute('data-tab') === tabName;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    contents.forEach(c => {
        c.classList.toggle('active', c.getAttribute('id') === 'tab-' + tabName);
    });
}

// ---------- 面板构建 ----------
function buildToastContainer() {
    if (document.getElementById('bili-cmt-toast-container')) return;
    const box = document.createElement('div');
    box.id = 'bili-cmt-toast-container';
    box.className = 'bili-cmt-toast-container';
    document.body.appendChild(box);
}

function buildPanel() {
    if (document.getElementById('bili-cmt-panel')) return;

    const panel = document.createElement('div');
    panel.id = 'bili-cmt-panel';
    panel.className = 'bili-cmt-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'B站评论区导出工具');
    panel.innerHTML = `
        <div class="bili-cmt-header">
            <div class="bili-cmt-header-left">
                <div class="bili-cmt-brand-mark">${ENTRY_ICON_SVG}</div>
                <div class="bili-cmt-title-area">
                    <h3>评论区导出 <span class="bili-cmt-ver">v${SCRIPT_VERSION}</span></h3>
                    <span class="bili-cmt-subtitle">全站评论区抓取 · UP 主批量导出</span>
                </div>
            </div>
            <button id="bili-cmt-close-btn" class="bili-cmt-icon-btn" aria-label="关闭面板" title="关闭面板 (Esc)">
                ${CLOSE_ICON_SVG}
            </button>
        </div>
        <div class="bili-cmt-body" id="bili-cmt-body">
            <div class="bili-cmt-tabs" role="tablist" aria-label="导出模式">
                <div class="bili-cmt-tab active" role="tab" tabindex="0" aria-selected="true" data-tab="video">评论导出</div>
                <div class="bili-cmt-tab" role="tab" tabindex="0" aria-selected="false" data-tab="up">UP主批量</div>
            </div>

            <div class="bili-cmt-tab-content active" id="tab-video">
                <div class="bili-cmt-form-group">
                    <div class="bili-cmt-label-row">
                        <div class="bili-cmt-label-group">
                            <label for="video-bvid">评论区链接 / ID</label>
                            <span id="bili-cmt-target-pill" class="bili-cmt-target-pill" hidden></span>
                        </div>
                        <button type="button" id="bili-cmt-fill-bvid" class="bili-cmt-quick-fill" hidden>填入当前页面</button>
                    </div>
                    <div class="bili-cmt-input-wrap has-clear">
                        <input type="text" id="video-bvid" placeholder="BV / 动态 / 专栏 / 番剧 / 课程 / 漫画链接，或 type:oid" />
                        <button type="button" class="bili-cmt-input-clear" data-clear-for="video-bvid" aria-label="清空输入" title="清空">${CLEAR_ICON_SVG}</button>
                    </div>
                </div>
                <div class="bili-cmt-form-group">
                    <div class="bili-cmt-label-row">
                        <label>排序方式</label>
                        <span class="bili-cmt-hint">全量抓取建议选时间优先</span>
                    </div>
                    <div class="bili-cmt-segmented">
                        <label class="bili-cmt-segment-item">
                            <input type="radio" name="video-order" value="3" checked />
                            <span>热度优先</span>
                        </label>
                        <label class="bili-cmt-segment-item">
                            <input type="radio" name="video-order" value="2" />
                            <span>时间优先</span>
                        </label>
                    </div>
                </div>
                <div class="bili-cmt-switch-card">
                    <label class="bili-cmt-checkbox-label" for="video-subcomments">
                        <div class="bili-cmt-switch-text">
                            <span class="bili-cmt-switch-title">包含楼中楼子评论</span>
                            <span class="bili-cmt-switch-desc">同时抓取每条主评论下的二级回复</span>
                        </div>
                        <input type="checkbox" id="video-subcomments" checked />
                        <span class="bili-cmt-switch-track" aria-hidden="true"></span>
                    </label>
                </div>
                <div class="bili-cmt-form-row">
                    <div class="bili-cmt-form-group half">
                        <label for="video-limit">主评论限制</label>
                        <div class="bili-cmt-input-wrap has-unit">
                            <input type="number" id="video-limit" placeholder="不限" min="1" />
                            <span class="bili-cmt-input-unit">条</span>
                        </div>
                    </div>
                    <div class="bili-cmt-form-group half">
                        <div class="bili-cmt-label-row">
                            <label for="video-delay">请求间隔</label>
                            <span class="bili-cmt-hint">建议 ≥500</span>
                        </div>
                        <div class="bili-cmt-input-wrap has-unit">
                            <input type="number" id="video-delay" value="500" min="100" />
                            <span class="bili-cmt-input-unit">ms</span>
                        </div>
                    </div>
                </div>
                <button id="video-start-btn" class="bili-cmt-btn primary">${DOWNLOAD_ICON_SVG}<span>开始导出</span></button>
            </div>

            <div class="bili-cmt-tab-content" id="tab-up">
                <div class="bili-cmt-form-group">
                    <div class="bili-cmt-label-row">
                        <label for="up-mid">UP主 Mid / 主页链接</label>
                        <button type="button" id="bili-cmt-fill-mid" class="bili-cmt-quick-fill" hidden>填入当前 UP 主</button>
                    </div>
                    <div class="bili-cmt-input-wrap has-clear">
                        <input type="text" id="up-mid" placeholder="例如: 123344555 或主页链接" />
                        <button type="button" class="bili-cmt-input-clear" data-clear-for="up-mid" aria-label="清空输入" title="清空">${CLEAR_ICON_SVG}</button>
                    </div>
                </div>
                <div class="bili-cmt-form-group">
                    <label>视频排序方式</label>
                    <div class="bili-cmt-segmented">
                        <label class="bili-cmt-segment-item">
                            <input type="radio" name="up-order" value="pubdate" checked />
                            <span>最新投稿</span>
                        </label>
                        <label class="bili-cmt-segment-item">
                            <input type="radio" name="up-order" value="click" />
                            <span>最多播放</span>
                        </label>
                        <label class="bili-cmt-segment-item">
                            <input type="radio" name="up-order" value="stow" />
                            <span>最多收藏</span>
                        </label>
                    </div>
                </div>
                <div class="bili-cmt-form-row">
                    <div class="bili-cmt-form-group half">
                        <div class="bili-cmt-label-row">
                            <label for="up-pages">爬取页数</label>
                            <span class="bili-cmt-hint">30 条/页</span>
                        </div>
                        <div class="bili-cmt-input-wrap has-unit">
                            <input type="number" id="up-pages" value="3" min="1" />
                            <span class="bili-cmt-input-unit">页</span>
                        </div>
                    </div>
                    <div class="bili-cmt-form-group half">
                        <label for="up-skip">跳过前几页</label>
                        <div class="bili-cmt-input-wrap has-unit">
                            <input type="number" id="up-skip" value="0" min="0" />
                            <span class="bili-cmt-input-unit">页</span>
                        </div>
                    </div>
                </div>
                <div class="bili-cmt-switch-card">
                    <label class="bili-cmt-checkbox-label" for="up-subcomments">
                        <div class="bili-cmt-switch-text">
                            <span class="bili-cmt-switch-title">包含楼中楼子评论</span>
                            <span class="bili-cmt-switch-desc">同时抓取每部视频下的二级回复</span>
                        </div>
                        <input type="checkbox" id="up-subcomments" checked />
                        <span class="bili-cmt-switch-track" aria-hidden="true"></span>
                    </label>
                </div>
                <div class="bili-cmt-form-row">
                    <div class="bili-cmt-form-group half">
                        <label for="up-video-limit">单视频主评论限制</label>
                        <div class="bili-cmt-input-wrap has-unit">
                            <input type="number" id="up-video-limit" placeholder="不限" min="1" />
                            <span class="bili-cmt-input-unit">条</span>
                        </div>
                    </div>
                    <div class="bili-cmt-form-group half">
                        <div class="bili-cmt-label-row">
                            <label for="up-delay">请求间隔</label>
                            <span class="bili-cmt-hint">建议 ≥500</span>
                        </div>
                        <div class="bili-cmt-input-wrap has-unit">
                            <input type="number" id="up-delay" value="500" min="100" />
                            <span class="bili-cmt-input-unit">ms</span>
                        </div>
                    </div>
                </div>
                <button id="up-start-btn" class="bili-cmt-btn primary">${DOWNLOAD_ICON_SVG}<span>开始批量导出</span></button>
            </div>

            <div id="bili-cmt-progress-panel" class="bili-cmt-progress-panel">
                <div class="bili-cmt-progress-card">
                    <div class="bili-cmt-progress-header">
                        <div class="bili-cmt-progress-title-wrap">
                            <span class="bili-cmt-live-dot" aria-hidden="true"></span>
                            <h4 id="progress-title">正在准备导出...</h4>
                        </div>
                        <span id="progress-percent">0%</span>
                    </div>
                    <div class="bili-cmt-progress-bar-container">
                        <div id="progress-bar-fill" class="bili-cmt-progress-bar-fill" style="width: 0%;"></div>
                    </div>
                    <div class="bili-cmt-stats-summary">
                        <div>主评论 <span id="stats-main" class="bili-cmt-badge">0</span></div>
                        <div>子评论 <span id="stats-sub" class="bili-cmt-badge">0</span></div>
                        <div id="progress-speed">已抓取 0 条</div>
                    </div>
                </div>
                <div class="bili-cmt-console-box">
                    <div class="bili-cmt-console-bar">
                        <span>运行日志</span>
                        <button type="button" id="bili-cmt-copy-log-btn" class="bili-cmt-console-copy">复制日志</button>
                    </div>
                    <div id="console-log" class="bili-cmt-console">
                        <div class="log-line info">等待开始导出…</div>
                    </div>
                </div>
                <button id="progress-cancel-btn" class="bili-cmt-btn danger">取消导出</button>
            </div>

            <div id="bili-cmt-dashboard" class="bili-cmt-dashboard">
                <div class="dashboard-header">
                    <h4 id="dash-title">导出完成 · 数据统计</h4>
                    <button id="dashboard-back-btn" class="bili-cmt-btn-text">${BACK_ARROW_SVG}<span>返回设置</span></button>
                </div>
                <div id="dash-duration-row" class="dash-duration" style="display:none;"></div>
                <div class="dashboard-summary-cards">
                    <div class="summary-card">
                        <span class="card-num" id="dash-total">0</span>
                        <span class="card-label">总评论数</span>
                    </div>
                    <div class="summary-card">
                        <span class="card-num" id="dash-main">0</span>
                        <span class="card-label">主评论</span>
                    </div>
                    <div class="summary-card">
                        <span class="card-num" id="dash-sub">0</span>
                        <span class="card-label">楼中楼</span>
                    </div>
                </div>
                <div class="dashboard-charts">
                    <div class="chart-section">
                        <div class="chart-section-head">
                            <h5>IP 属地分布</h5>
                            <span class="chart-section-note">Top 5</span>
                        </div>
                        <div id="chart-ip" class="chart-container"></div>
                    </div>
                    <div class="chart-section">
                        <div class="chart-section-head">
                            <h5>用户等级分布</h5>
                            <span class="chart-section-note">LV1 – LV6</span>
                        </div>
                        <div id="chart-level" class="chart-container"></div>
                    </div>
                    <div class="chart-section">
                        <div class="chart-section-head">
                            <h5>性别比例</h5>
                        </div>
                        <div id="chart-sex" class="chart-container"></div>
                    </div>
                </div>
                <div class="dashboard-footer">
                    <button id="dashboard-download-btn" class="bili-cmt-btn primary" style="width: 100%;">
                        ${DOWNLOAD_ICON_SVG}<span>重新下载 CSV 文件</span>
                    </button>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(panel);

    // ---------- 事件绑定 ----------
    document.getElementById('bili-cmt-close-btn').addEventListener('click', () => togglePanel(false));

    const tabList = Array.from(document.querySelectorAll('.bili-cmt-tab'));
    tabList.forEach((tab, idx) => {
        tab.addEventListener('click', () => {
            if (isExporting) return;
            switchTab(tab.getAttribute('data-tab'));
        });
        tab.addEventListener('keydown', (e) => {
            if (isExporting) return;
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                switchTab(tab.getAttribute('data-tab'));
            } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                e.preventDefault();
                const nextIdx = (idx + (e.key === 'ArrowRight' ? 1 : -1) + tabList.length) % tabList.length;
                const nextTab = tabList[nextIdx];
                if (nextTab) {
                    switchTab(nextTab.getAttribute('data-tab'));
                    nextTab.focus();
                }
            }
        });
    });

    const copyLogBtn = document.getElementById('bili-cmt-copy-log-btn');
    if (copyLogBtn) {
        copyLogBtn.addEventListener('click', async () => {
            const consoleEl = document.getElementById('console-log');
            const text = consoleEl ? (consoleEl.innerText || consoleEl.textContent || '').trim() : '';
            if (!text) {
                toast('暂无可复制的日志', 'info');
                return;
            }
            try {
                if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
                    await navigator.clipboard.writeText(text);
                    toast('已复制运行日志到剪贴板', 'success');
                } else {
                    toast('当前环境不支持剪贴板写入', 'error');
                }
            } catch (err) {
                toast('复制失败：' + (err.message || '权限被拒绝'), 'error');
            }
        });
    }

    const cancelBtn = document.getElementById('progress-cancel-btn');
    cancelBtn.addEventListener('click', () => {
        shouldCancel = true;
        cancelBtn.disabled = true;
        cancelBtn.innerText = '正在取消...';
        // 同时中断在途请求：否则最长要等一个 15s 超时的请求才能停下
        if (exportController) exportController.abort();
        log('正在取消导出，已中断在途请求...', 'warn');
    });

    /**
     * 统一收尾：无论正常结束还是用户中断，都把已抓取的数据落盘，避免几十分钟的抓取白费。
     */
    function finishExport(result, filename, interruptedLabel, doneLabel) {
        const total = result.allComments.length;
        const incomplete = !result.completed;

        if (incomplete) {
            log(`${interruptedLabel}：已抓取 ${total} 条，将保存已抓取的部分数据。`, 'warn');
        }
        if (total === 0) {
            toast(incomplete ? '导出已中断，且未抓取到任何数据' : '没有抓取到任何评论数据', 'error', 5000);
            return;
        }

        const finalName = incomplete ? filename.replace(/\.csv$/i, '_中断.csv') : filename;
        log('正在保存 CSV 文件...', 'success');
        downloadCSV(result.allComments, finalName);
        displayStats(result.allComments, result.stats, finalName, incomplete);

        if (incomplete) {
            toast(`已中断，已保存 ${total} 条评论（数据可能不完整）`, 'info', 5000);
        } else {
            toast(`${doneLabel}，共 ${total} 条评论，已开始下载 CSV`, 'success', 4200);
        }
    }

    document.getElementById('dashboard-back-btn').addEventListener('click', () => setView('form'));

    document.getElementById('dashboard-download-btn').addEventListener('click', () => {
        if (!currentExportedComments.length) {
            toast('没有可重新下载的数据', 'error');
            return;
        }
        downloadCSV(currentExportedComments, currentFilename);
        toast('已开始下载 CSV 文件', 'success');
    });

    const bvidInput = document.getElementById('video-bvid');
    const midInput = document.getElementById('up-mid');
    bvidInput.addEventListener('input', () => {
        bvidTouched = true;
        if (selectedTargetContext && bvidInput.value.trim() !== selectedTargetContext.display) {
            selectedTargetContext = null;
        }
        syncInputActions();
    });
    midInput.addEventListener('input', () => { midTouched = true; syncInputActions(); });
    bvidInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') document.getElementById('video-start-btn').click();
    });
    midInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') document.getElementById('up-start-btn').click();
    });

    document.querySelectorAll('.bili-cmt-input-clear').forEach(btn => {
        btn.addEventListener('click', () => {
            const targetId = btn.getAttribute('data-clear-for');
            const target = document.getElementById(targetId);
            if (!target) return;
            target.value = '';
            if (targetId === 'video-bvid') {
                bvidTouched = true;
                selectedTargetContext = null;
            }
            if (targetId === 'up-mid') midTouched = true;
            syncInputActions();
            target.focus();
        });
    });

    const fillBvidBtn = document.getElementById('bili-cmt-fill-bvid');
    if (fillBvidBtn) {
        fillBvidBtn.addEventListener('click', () => {
            const ctx = getPageContext();
            const currentVal = ctx.display || ctx.bvid;
            if (!currentVal) return;
            bvidInput.value = currentVal;
            bvidTouched = false;
            selectedTargetContext = null;
            syncInputActions();
            bvidInput.focus();
        });
    }
    const fillMidBtn = document.getElementById('bili-cmt-fill-mid');
    if (fillMidBtn) {
        fillMidBtn.addEventListener('click', () => {
            const ctx = getPageContext();
            if (!ctx.mid) return;
            midInput.value = ctx.mid;
            midTouched = false;
            syncInputActions();
            midInput.focus();
        });
    }

    // ---------- 全站评论区导出 ----------
    document.getElementById('video-start-btn').addEventListener('click', async () => {
        if (isExporting) return;
        const rawInput = bvidInput.value.trim();
        const parsed = parseCommentTarget(rawInput);
        if (!parsed) {
            flagInvalid(bvidInput, '请输入合法的视频 / 动态 / 专栏 / 番剧 / 课程 / 漫画链接或 ID（也支持 type:oid）');
            return;
        }
        // 文档：mode 2 = 仅按时间，3 = 仅按热度
        const mode = parseInt(document.querySelector('input[name="video-order"]:checked').value, 10) === 2 ? 2 : 3;
        const includeSub = document.getElementById('video-subcomments').checked;
        const limit = clampInt(document.getElementById('video-limit').value, 0, 100000, 0);
        const delayVal = clampInt(document.getElementById('video-delay').value, 100, 10000, 500);

        persistSettings();
        isExporting = true;
        shouldCancel = false;
        exportController = new AbortController();
        exportStartTime = Date.now();
        setEntryExporting(true);
        // 请求间隔改由全局令牌桶统一调度（并发抓取时也只有它能约束整体 QPS）
        rateLimiter.setInterval(delayVal);

        const initialLabel = parsed.needsResolve
            ? '正在解析评论区信息...'
            : `${parsed.kind === 'bangumi' ? '番剧' : getCommentTypeLabel(parsed.type)}评论导出中...`;
        startProgressUI(initialLabel);

        const matchedCtx = (selectedTargetContext && rawInput === selectedTargetContext.display)
            ? selectedTargetContext
            : null;

        try {
            const resolved = await resolveCommentTarget(parsed, { signal: exportController.signal });
            const typeLabel = resolved.kind === 'bangumi' ? '番剧' : getCommentTypeLabel(resolved.type);
            setProgressTitle(`${typeLabel}评论导出中...`);

            const result = await exportVideoComments(
                resolved.oid,
                resolved.targetId,
                mode,
                includeSub,
                limit,
                { signal: exportController.signal, type: resolved.type }
            );
            const title = getTargetTitle(
                {
                    ...resolved,
                    title: resolved.title || (matchedCtx ? matchedCtx.title : '')
                },
                matchedCtx ? matchedCtx.sourceEl : null
            );
            const filename = sanitizeFilename(`${title}_${resolved.targetId}_评论.csv`);
            finishExport(result, filename, '导出已中断', '导出完成');
        } catch (err) {
            if (isAbortError(err)) {
                log('导出已取消。', 'warn');
                toast('导出已取消', 'info');
            } else {
                log(`导出失败：${err.message}`, 'error');
                toast(`导出失败：${err.message}`, 'error', 5000);
            }
        } finally {
            isExporting = false;
            exportController = null;
            rateLimiter.setInterval(0);
            setEntryExporting(false);
        }
    });

    // ---------- UP 主批量导出 ----------
    document.getElementById('up-start-btn').addEventListener('click', async () => {
        if (isExporting) return;
        const parsedMid = parseMidInput(midInput.value);
        if (!parsedMid) {
            flagInvalid(midInput, '请输入合法的 UP 主 Mid 或主页链接');
            return;
        }
        const pages = clampInt(document.getElementById('up-pages').value, 1, 50, 3);
        const skip = clampInt(document.getElementById('up-skip').value, 0, 10000, 0);
        const includeSub = document.getElementById('up-subcomments').checked;
        const limit = clampInt(document.getElementById('up-video-limit').value, 0, 100000, 0);
        const delayVal = clampInt(document.getElementById('up-delay').value, 100, 10000, 500);

        persistSettings();
        isExporting = true;
        shouldCancel = false;
        exportController = new AbortController();
        exportStartTime = Date.now();
        setEntryExporting(true);
        rateLimiter.setInterval(delayVal);
        startProgressUI('UP 主视频批量导出中...');

        try {
            const result = await exportUpComments(
                parsedMid,
                pages,
                skip,
                includeSub,
                limit,
                { signal: exportController.signal }
            );
            const upName = getUpName();
            const filename = sanitizeFilename(`UP主_${upName || parsedMid}_视频评论.csv`);
            finishExport(result, filename, '批量导出已中断', '批量导出完成');
        } catch (err) {
            if (isAbortError(err)) {
                log('批量导出已取消。', 'warn');
                toast('批量导出已取消', 'info');
            } else {
                log(`批量导出失败：${err.message}`, 'error');
                toast(`批量导出失败：${err.message}`, 'error', 5000);
            }
        } finally {
            isExporting = false;
            exportController = null;
            rateLimiter.setInterval(0);
            setEntryExporting(false);
        }
    });

    // ---------- 面板拖拽 ----------
    const header = panel.querySelector('.bili-cmt-header');
    let isDragging = false;
    let dragOffsetX = 0;
    let dragOffsetY = 0;

    header.addEventListener('mousedown', (e) => {
        if (e.target.closest('.bili-cmt-icon-btn')) return;
        isDragging = true;
        panel.classList.add('bili-cmt-dragging');
        const rect = panel.getBoundingClientRect();
        dragOffsetX = e.clientX - rect.left;
        dragOffsetY = e.clientY - rect.top;
        e.preventDefault();
    });

    document.addEventListener('mousemove', (e) => {
        if (!isDragging) return;
        const newLeft = Math.max(8, Math.min(window.innerWidth - 100, e.clientX - dragOffsetX));
        const newTop = Math.max(8, Math.min(window.innerHeight - 60, e.clientY - dragOffsetY));
        panel.style.left = newLeft + 'px';
        panel.style.top = newTop + 'px';
        panel.style.right = 'auto';
        panel.style.bottom = 'auto';
    });

    document.addEventListener('mouseup', () => {
        if (!isDragging) return;
        isDragging = false;
        panel.classList.remove('bili-cmt-dragging');
    });

    if (typeof window.addEventListener === 'function') {
        window.addEventListener('resize', () => {
            if (!panel.style.left || panel.style.left === 'auto') return;
            const curLeft = parseFloat(panel.style.left) || 0;
            const curTop = parseFloat(panel.style.top) || 0;
            panel.style.left = Math.max(8, Math.min(window.innerWidth - 100, curLeft)) + 'px';
            panel.style.top = Math.max(8, Math.min(window.innerHeight - 60, curTop)) + 'px';
        });
    }
}

// ---------- URL 上下文感知 ----------
let lastDetectedDisplay = '';
let lastDetectedMid = '';
let bvidTouched = false;
let midTouched = false;

function handleUrlChange() {
    const ctx = getPageContext();
    const bvidInput = document.getElementById('video-bvid');
    const midInput = document.getElementById('up-mid');
    const currentTarget = ctx.display || ctx.bvid;

    if (currentTarget && bvidInput && currentTarget !== lastDetectedDisplay) {
        lastDetectedDisplay = currentTarget;
        selectedTargetContext = null;
        if (!bvidTouched || !bvidInput.value.trim()) {
            bvidInput.value = currentTarget;
            bvidTouched = false;
            if (!ctx.mid) switchTab('video');
        }
    }

    if (ctx.mid && midInput && ctx.mid !== lastDetectedMid) {
        lastDetectedMid = ctx.mid;
        if (!midTouched || !midInput.value.trim()) {
            midInput.value = ctx.mid;
            midTouched = false;
            switchTab('up');
        }
    }

    syncInputActions();

    // 页面尚未 load 时由 init() 在 load 后统一启动，避免启动期 replaceState 提前起定时器
    if (pageLoadStamp < 0) return;

    // SPA 路由变化后工具栏会被重建；这里只排队，具体注入时机由稳定性判断决定
    scheduleInject();
    startEntryWatchdog();
    try { scanCommentSectionEntries(); } catch (e) { /* 忽略 */ }
}

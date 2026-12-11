// ==========================================
// 9. Dashboard Visualization
// ==========================================
function formatDuration(ms) {
    const totalSec = Math.floor(ms / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    if (m > 0) return `${m}分${s}秒`;
    return `${s}秒`;
}

function sendDesktopNotification(title, body) {
    if (!('Notification' in window)) return;
    if (Notification.permission === 'granted') {
        new Notification(title, { body, icon: 'https://raw.githubusercontent.com/Noctyn/bilibili-comment-exporter/main/assets/logo.svg' });
    } else if (Notification.permission !== 'denied') {
        Notification.requestPermission().then(perm => {
            if (perm === 'granted') {
                new Notification(title, { body, icon: 'https://raw.githubusercontent.com/Noctyn/bilibili-comment-exporter/main/assets/logo.svg' });
            }
        });
    }
}

const CHECK_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><polyline points="8.5 12.5 11 15 15.5 9.5"></polyline></svg>';
const WARN_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><line x1="12" y1="8" x2="12" y2="12.5"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>';
const BACK_ARROW_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"></polyline></svg>';
const CLEAR_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"></path></svg>';

function displayStats(comments, stats, filename, incomplete = false) {
    currentExportedComments = comments;
    currentFilename = filename;

    document.getElementById('bili-cmt-progress-panel').style.display = 'none';

    const dash = document.getElementById('bili-cmt-dashboard');
    dash.style.display = 'flex';

    const total = stats.main + stats.sub;
    document.getElementById('dash-total').innerText = total;
    document.getElementById('dash-main').innerText = stats.main;
    document.getElementById('dash-sub').innerText = stats.sub;

    const dashTitle = document.getElementById('dash-title');
    if (dashTitle) dashTitle.innerText = incomplete ? '导出已中断 · 数据统计' : '导出完成 · 数据统计';

    // Show export duration
    const durationRow = document.getElementById('dash-duration-row');
    if (durationRow && exportStartTime > 0) {
        const elapsed = Date.now() - exportStartTime;
        const prefix = incomplete ? '已中断，' : '已完成，';
        durationRow.classList.toggle('is-incomplete', incomplete);
        durationRow.innerHTML = `${incomplete ? WARN_ICON_SVG : CHECK_ICON_SVG}<span>${prefix}耗时 ${formatDuration(elapsed)} · 共 ${total} 条评论</span>`;
        durationRow.style.display = 'flex';
    }

    // Desktop notification
    sendDesktopNotification(
        'bilibili-comment-exporter',
        incomplete ? `导出已中断，已保存 ${total} 条评论。` : `导出完成！共 ${total} 条评论。`
    );

    // Render IP locations Top 5
    const ipContainer = document.getElementById('chart-ip');
    ipContainer.innerHTML = '';
    const sortedIps = Object.keys(stats.ip)
        .map(loc => ({ loc, count: stats.ip[loc] }))
        .sort((a, b) => b.count - a.count);

    const topIps = sortedIps.slice(0, 5);
    const maxCount = topIps.length > 0 ? topIps[0].count : 1;

    if (topIps.length === 0) {
        ipContainer.innerHTML = '<div class="chart-empty">暂无 IP 属地数据<br>（需登录 B 站后才会返回该字段）</div>';
    } else {
        topIps.forEach((item, idx) => {
            const rank = idx + 1;
            const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
            const fillPct = maxCount > 0 ? Math.round((item.count / maxCount) * 100) : 0;

            const row = document.createElement('div');
            row.className = `chart-bar-row rank-${rank}`;

            const rankEl = document.createElement('span');
            rankEl.className = `chart-rank${rank === 1 ? ' top-1' : ''}`;
            rankEl.textContent = String(rank);

            const labelEl = document.createElement('div');
            labelEl.className = 'chart-bar-label';
            labelEl.title = item.loc;
            labelEl.textContent = item.loc;

            const barBg = document.createElement('div');
            barBg.className = 'chart-bar-bg';
            const barFill = document.createElement('div');
            barFill.className = 'chart-bar-fill';
            barFill.style.width = `${fillPct}%`;
            barBg.appendChild(barFill);

            const valEl = document.createElement('div');
            valEl.className = 'chart-bar-val';
            valEl.textContent = `${item.count}次 (${pct}%)`;

            row.appendChild(rankEl);
            row.appendChild(labelEl);
            row.appendChild(barBg);
            row.appendChild(valEl);
            ipContainer.appendChild(row);
        });
    }

    // Render levels
    const levelContainer = document.getElementById('chart-level');
    levelContainer.innerHTML = '';
    const levels = [1, 2, 3, 4, 5, 6];
    const lvlTotal = levels.reduce((sum, l) => sum + (stats.level[l] || 0), 0);
    const maxLvlCount = Math.max(...levels.map(l => stats.level[l] || 0));

    const levelStatsContainer = document.createElement('div');
    levelStatsContainer.className = 'level-stats-container';

    levels.forEach(lvl => {
        const count = stats.level[lvl] || 0;
        const pct = lvlTotal > 0 ? Math.round((count / lvlTotal) * 100) : 0;
        const fillPct = maxLvlCount > 0 ? Math.round((count / maxLvlCount) * 100) : 0;

        const row = document.createElement('div');
        row.className = 'level-row';
        row.innerHTML = `
            <div class="level-label lv${lvl}">LV${lvl}</div>
            <div class="level-bar-bg">
                <div class="level-bar-fill lv${lvl}" style="width: ${fillPct}%"></div>
            </div>
            <div class="level-val">${count} (${pct}%)</div>
        `;
        levelStatsContainer.appendChild(row);
    });
    levelContainer.appendChild(levelStatsContainer);

    // Render genders
    const sexContainer = document.getElementById('chart-sex');
    const m = stats.sex['男'] || 0;
    const f = stats.sex['女'] || 0;
    const s = stats.sex['保密'] || 0;

    const mPct = total > 0 ? Math.round((m / total) * 100) : 0;
    const fPct = total > 0 ? Math.round((f / total) * 100) : 0;
    const sPct = total > 0 ? Math.round((s / total) * 100) : 0;
    const mSeg = total > 0 ? ((m / total) * 100).toFixed(2) : '0';
    const fSeg = total > 0 ? ((f / total) * 100).toFixed(2) : '0';
    const sSeg = total > 0 ? ((s / total) * 100).toFixed(2) : '0';

    const genderIcon = (kind, svg) => `
            <div class="gender-item ${kind}">
                <span class="g-icon">${svg}</span>
                <div class="g-meta">
                    <div class="g-pct-row">
                        <span class="g-label">${kind === 'male' ? '男' : kind === 'female' ? '女' : '保密'}</span>
                        <span class="g-pct">${kind === 'male' ? mPct : kind === 'female' ? fPct : sPct}%</span>
                    </div>
                    <span class="g-count">${kind === 'male' ? m : kind === 'female' ? f : s} 条</span>
                </div>
            </div>`;

    sexContainer.innerHTML = `
        <div class="gender-ratio-bar" aria-hidden="true">
            <div class="gender-ratio-seg male" style="width: ${mSeg}%"></div>
            <div class="gender-ratio-seg female" style="width: ${fSeg}%"></div>
            <div class="gender-ratio-seg secret" style="width: ${sSeg}%"></div>
        </div>
        <div class="gender-stats-container">
            ${genderIcon('male', '<svg class="g-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="14" r="5"></circle><line x1="19" y1="5" x2="13.6" y2="10.4"></line><polyline points="14 5 19 5 19 10"></polyline></svg>')}
            ${genderIcon('female', '<svg class="g-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="9" r="5"></circle><line x1="12" y1="14" x2="12" y2="21"></line><line x1="9" y1="18" x2="15" y2="18"></line></svg>')}
            ${genderIcon('secret', '<svg class="g-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>')}
        </div>
    `;
}

// ==UserScript==
// @name         bilibili-comment-exporter
// @namespace    https://github.com/Noctyn/bilibili-comment-exporter
// @homepageURL  https://github.com/Noctyn/bilibili-comment-exporter
// @supportURL   https://github.com/Noctyn/bilibili-comment-exporter/issues
// @updateURL    https://raw.githubusercontent.com/Noctyn/bilibili-comment-exporter/main/bilibili_comment_exporter.user.js
// @downloadURL  https://raw.githubusercontent.com/Noctyn/bilibili-comment-exporter/main/bilibili_comment_exporter.user.js
// @version      0.7.0
// @description  一款基于 Bilibili API 的全站评论区导出工具，支持视频、列表、番剧、课程、动态/图文（Opus）、专栏、音频、话题、节日、活动、漫画、小黑屋、直播间及多语言路径等任意评论区导出为 CSV（UTF-8 BOM 防乱码），并带有实时 IP 属地、等级及性别数据统计看板。
// @author       Noctyn
// @license      MIT
// @icon         https://raw.githubusercontent.com/Noctyn/bilibili-comment-exporter/main/assets/logo.svg
// @match        *://www.bilibili.com/*
// @match        *://t.bilibili.com/*
// @match        *://space.bilibili.com/*
// @match        *://h.bilibili.com/*
// @match        *://live.bilibili.com/*
// @match        *://manga.bilibili.com/*
// @grant        none
// @run-at       document-end
// ==/UserScript==

(function () {
    'use strict';

    // ---------- 样式资源（由 src/styles/*.css 自动内联） ----------
    const CSS_STYLES = `
        /* ========== 视频工具栏入口 ========== */
        .bili-cmt-entry {
            display: flex;
            align-items: center;
            gap: 6px;
            cursor: pointer;
            font-size: 13px;
            font-weight: 500;
            line-height: 1;
            color: #61666d;
            height: 100%;
            padding: 0 8px;
            border-radius: 6px;
            user-select: none;
            -webkit-user-select: none;
            white-space: nowrap;
            transition: color 160ms cubic-bezier(0.23, 1, 0.32, 1), background-color 160ms cubic-bezier(0.23, 1, 0.32, 1), transform 140ms cubic-bezier(0.23, 1, 0.32, 1);
            font-family: "PingFang SC", "HarmonyOS Sans SC", "Microsoft YaHei", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        }
        .bili-cmt-entry:hover { color: #00aeec; }
        .bili-cmt-entry:active { color: #00a1d6; transform: scale(0.96); }
        .bili-cmt-entry:focus-visible { outline: 2px solid #00aeec; outline-offset: 2px; }
        .bili-cmt-entry svg { display: block; width: 24px; height: 24px; flex-shrink: 0; }
        .bili-cmt-entry.bili-cmt-dark { color: #a2a7ae; }
        .bili-cmt-entry.bili-cmt-dark:hover { color: #40c4f5; }
        .bili-cmt-entry.is-exporting { color: #d63b6b; background: rgba(251, 114, 153, 0.08); }
        .bili-cmt-entry.bili-cmt-dark.is-exporting { color: #ff85ad; background: rgba(251, 114, 153, 0.16); }
        .bili-cmt-entry.is-exporting::after,
        .bili-cmt-entry-space.is-exporting::after,
        .bili-cmt-entry-bangumi.is-exporting::after {
            content: "";
            width: 6px;
            height: 6px;
            border-radius: 50%;
            background: #fb7299;
            margin-left: 2px;
            animation: bcePulse 1.4s ease-in-out infinite;
        }

        /* ========== 番剧工具栏入口 ========== */
        .bili-cmt-entry-bangumi {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            box-sizing: content-box;
            height: 28px;
            padding: 0 8px 12px 0;
            margin: 0;
            vertical-align: baseline;
            border-radius: 6px;
            color: #61666d;
            font-size: 14px;
            font-weight: 500;
            line-height: 28px;
            font-family: "PingFang SC", "HarmonyOS Sans SC", "Microsoft YaHei", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
            cursor: pointer;
            user-select: none;
            -webkit-user-select: none;
            white-space: nowrap;
            transition: color 160ms cubic-bezier(0.23, 1, 0.32, 1), background-color 160ms cubic-bezier(0.23, 1, 0.32, 1), transform 140ms cubic-bezier(0.23, 1, 0.32, 1);
        }
        .bili-cmt-entry-bangumi:hover { color: #00aeec; }
        .bili-cmt-entry-bangumi:active { color: #00a1d6; transform: scale(0.96); }
        .bili-cmt-entry-bangumi:focus-visible { outline: 2px solid #00aeec; outline-offset: 2px; }
        .bili-cmt-entry-bangumi svg { display: block; width: 24px; height: 24px; flex-shrink: 0; }
        .bili-cmt-entry-bangumi.bili-cmt-dark { color: #a2a7ae; }
        .bili-cmt-entry-bangumi.bili-cmt-dark:hover { color: #40c4f5; }
        .bili-cmt-entry-bangumi.is-exporting { color: #d63b6b; background: rgba(251, 114, 153, 0.08); }
        .bili-cmt-entry-bangumi.bili-cmt-dark.is-exporting { color: #ff85ad; background: rgba(251, 114, 153, 0.16); }

        /* ========== 图文/动态详情侧边栏入口 ========== */
        .bili-cmt-entry-side {
            width: 46px;
            min-height: 42px;
            padding: 0;
            margin: 16px 0 0;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 0;
            color: #9499a0;
            font-family: "PingFang SC", "HarmonyOS Sans SC", "Microsoft YaHei", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
            cursor: pointer;
            user-select: none;
            -webkit-user-select: none;
            transition: color 160ms cubic-bezier(0.23, 1, 0.32, 1), transform 140ms cubic-bezier(0.23, 1, 0.32, 1);
        }
        .bili-cmt-entry-side svg { display: block; width: 24px; height: 24px; color: #61666d; flex-shrink: 0; transition: color 160ms cubic-bezier(0.23, 1, 0.32, 1); }
        .bili-cmt-entry-side .side-toolbar__action__text { margin: 4px 0 0; font-size: 12px; line-height: 14px; color: inherit; }
        .bili-cmt-entry-side:hover,
        .bili-cmt-entry-side:hover svg { color: #00aeec; }
        .bili-cmt-entry-side:active { transform: scale(0.95); }
        .bili-cmt-entry-side:focus-visible { outline: 2px solid #00aeec; outline-offset: 2px; border-radius: 6px; }
        .bili-cmt-entry-side.bili-cmt-dark { color: #868c95; }
        .bili-cmt-entry-side.bili-cmt-dark svg { color: #a2a7ae; }
        .bili-cmt-entry-side.bili-cmt-dark:hover,
        .bili-cmt-entry-side.bili-cmt-dark:hover svg { color: #40c4f5; }
        .bili-cmt-entry-side.is-exporting,
        .bili-cmt-entry-side.is-exporting svg { color: #fb7299; }

        /* ========== 空间页入口 ========== */
        .bili-cmt-entry-space {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 6px;
            height: 34px;
            padding: 0 16px;
            margin-left: 8px;
            border: 1px solid rgba(255, 255, 255, 0.22);
            border-radius: 8px;
            background: rgba(255, 255, 255, 0.16);
            backdrop-filter: blur(8px);
            -webkit-backdrop-filter: blur(8px);
            color: #fff;
            font-size: 14px;
            font-weight: 600;
            line-height: 1;
            font-family: "PingFang SC", "HarmonyOS Sans SC", "Microsoft YaHei", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
            cursor: pointer;
            user-select: none;
            -webkit-user-select: none;
            white-space: nowrap;
            transition: background-color 160ms cubic-bezier(0.23, 1, 0.32, 1), border-color 160ms cubic-bezier(0.23, 1, 0.32, 1), transform 140ms cubic-bezier(0.23, 1, 0.32, 1);
        }
        .bili-cmt-entry-space:hover { background: rgba(255, 255, 255, 0.28); border-color: rgba(255, 255, 255, 0.36); }
        .bili-cmt-entry-space:active { transform: scale(0.96); }
        .bili-cmt-entry-space:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
        .bili-cmt-entry-space svg { width: 16px; height: 16px; }
        .bili-cmt-entry-space.is-exporting { background: rgba(251, 114, 153, 0.85); border-color: rgba(255, 255, 255, 0.45); }
        .bili-cmt-entry-space.bili-cmt-entry-space-legacy {
            height: 38px;
            border-color: #e3e5e7;
            background: #f1f2f3;
            color: #61666d;
            backdrop-filter: none;
            -webkit-backdrop-filter: none;
        }
        .bili-cmt-entry-space.bili-cmt-entry-space-legacy:hover { background: #e3e5e7; color: #d63b6b; }

        /* ========== Toast ========== */
        .bili-cmt-toast-container {
            position: fixed;
            top: 24px;
            left: 50%;
            transform: translateX(-50%);
            z-index: 2147483647;
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 8px;
            pointer-events: none;
            font-family: "PingFang SC", "HarmonyOS Sans SC", "Microsoft YaHei", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        }
        .bili-cmt-toast {
            pointer-events: auto;
            cursor: pointer;
            display: flex;
            align-items: center;
            gap: 8px;
            background: rgba(24, 25, 28, 0.94);
            backdrop-filter: blur(10px);
            -webkit-backdrop-filter: blur(10px);
            border: 1px solid rgba(255, 255, 255, 0.1);
            color: #fff;
            font-size: 13px;
            font-weight: 500;
            padding: 10px 16px;
            border-radius: 10px;
            box-shadow: 0 8px 28px rgba(0, 0, 0, 0.24);
            animation: bceToastIn 220ms cubic-bezier(0.23, 1, 0.32, 1);
            max-width: 68vw;
            word-break: break-word;
            line-height: 1.4;
        }
        .bili-cmt-toast svg { width: 16px; height: 16px; flex-shrink: 0; }
        .bili-cmt-toast.success svg { color: #5ad48a; }
        .bili-cmt-toast.error svg { color: #ff7a7a; }
        .bili-cmt-toast.info svg { color: #60c8f5; }
        .bili-cmt-toast.out { animation: bceToastOut 180ms cubic-bezier(0.23, 1, 0.32, 1) forwards; }
        @keyframes bceToastIn {
            from { opacity: 0; transform: translateY(-10px) scale(0.97); }
            to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes bceToastOut {
            to { opacity: 0; transform: translateY(-8px) scale(0.98); }
        }
        @keyframes bcePulse {
            0%, 100% { opacity: 1; transform: scale(1); }
            50% { opacity: 0.45; transform: scale(0.85); }
        }

        /* ========== 面板基础 ========== */
        .bili-cmt-panel {
            /* 浅色主题令牌（对齐 B 站 Web 端取色，兼顾文本对比度 ≥ 4.5:1） */
            --bce-brand: #fb7299;
            --bce-brand-hover: #ff85ad;
            --bce-brand-active: #e45c87;
            --bce-brand-text: #d63b6b;
            --bce-brand-weak: rgba(251, 114, 153, 0.11);
            --bce-brand-shadow: 0 4px 12px rgba(251, 114, 153, 0.28);
            --bce-blue: #009bd6;
            --bce-green: #0a8f49;
            --bce-green-weak: rgba(15, 169, 88, 0.1);
            --bce-orange: #c96a00;
            --bce-orange-weak: rgba(255, 138, 0, 0.12);
            --bce-red: #dc3f47;
            --bce-red-weak: rgba(244, 91, 91, 0.08);
            --bce-text-1: #18191c;
            --bce-text-2: #52575e;
            --bce-text-3: #6e747c;
            --bce-line: #dfe1e5;
            --bce-line-weak: #eff0f2;
            --bce-fill-1: #f6f7f9;
            --bce-fill-2: #edeff2;
            --bce-surface: #ffffff;
            --bce-seg-active: #ffffff;
            --bce-shadow: 0 18px 48px rgba(15, 20, 30, 0.14), 0 4px 12px rgba(15, 20, 30, 0.05);
            --bce-shadow-sm: 0 1px 3px rgba(15, 20, 30, 0.08), 0 1px 1px rgba(15, 20, 30, 0.04);
            --bce-ease-out: cubic-bezier(0.23, 1, 0.32, 1);

            position: fixed;
            right: 24px;
            bottom: 24px;
            width: 452px;
            max-width: calc(100vw - 32px);
            z-index: 100000;
            background: var(--bce-surface);
            border: 1px solid var(--bce-line);
            border-radius: 14px;
            box-shadow: var(--bce-shadow);
            font-family: "PingFang SC", "HarmonyOS Sans SC", "Microsoft YaHei", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
            color: var(--bce-text-1);
            display: flex;
            flex-direction: column;
            max-height: min(88vh, 880px);
            overflow: hidden;
            box-sizing: border-box;
            text-align: left;
            -webkit-font-smoothing: antialiased;
            transform-origin: bottom right;
            opacity: 0;
            visibility: hidden;
            transform: translateY(10px) scale(0.96);
            transition: opacity 150ms var(--bce-ease-out), transform 150ms var(--bce-ease-out), visibility 150ms;
        }
        .bili-cmt-panel.bili-cmt-open {
            opacity: 1;
            visibility: visible;
            transform: none;
            transition: opacity 220ms var(--bce-ease-out), transform 220ms var(--bce-ease-out), visibility 0ms;
        }
        .bili-cmt-panel.bili-cmt-dragging {
            transition: none;
            user-select: none;
            -webkit-user-select: none;
        }
        .bili-cmt-panel.bili-cmt-dark {
            --bce-brand-text: #ff85ad;
            --bce-brand-weak: rgba(251, 114, 153, 0.16);
            --bce-brand-shadow: 0 4px 14px rgba(251, 114, 153, 0.22);
            --bce-blue: #40c4f5;
            --bce-green: #45d187;
            --bce-green-weak: rgba(69, 209, 135, 0.14);
            --bce-orange: #ffa940;
            --bce-orange-weak: rgba(255, 169, 64, 0.14);
            --bce-red: #ff7875;
            --bce-red-weak: rgba(255, 120, 117, 0.12);
            --bce-text-1: #eceef0;
            --bce-text-2: #adb2b9;
            --bce-text-3: #868c95;
            --bce-line: #32353a;
            --bce-line-weak: #27292e;
            --bce-fill-1: #1a1b1f;
            --bce-fill-2: #282a2f;
            --bce-surface: #212226;
            --bce-seg-active: #34373d;
            --bce-shadow: 0 20px 52px rgba(0, 0, 0, 0.65), 0 4px 14px rgba(0, 0, 0, 0.45);
            --bce-shadow-sm: 0 1px 3px rgba(0, 0, 0, 0.45);
        }

        .bili-cmt-panel ::selection { background: var(--bce-brand-weak); color: var(--bce-text-1); }
        .bili-cmt-panel input { caret-color: var(--bce-brand); }
        .bili-cmt-panel ::-webkit-scrollbar { width: 6px; height: 6px; }
        .bili-cmt-panel ::-webkit-scrollbar-track { background: transparent; }
        .bili-cmt-panel ::-webkit-scrollbar-thumb { background: var(--bce-line); border-radius: 3px; }
        .bili-cmt-panel ::-webkit-scrollbar-thumb:hover { background: var(--bce-text-3); }

        /* ========== 头部 ========== */
        .bili-cmt-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 12px;
            padding: 14px 16px;
            border-bottom: 1px solid var(--bce-line-weak);
            cursor: grab;
            flex-shrink: 0;
            user-select: none;
            -webkit-user-select: none;
        }
        .bili-cmt-header:active { cursor: grabbing; }
        .bili-cmt-header-left { display: flex; align-items: center; gap: 10px; min-width: 0; }
        .bili-cmt-brand-mark {
            width: 32px;
            height: 32px;
            border-radius: 9px;
            background: var(--bce-brand-weak);
            color: var(--bce-brand);
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
        }
        .bili-cmt-brand-mark svg { width: 18px; height: 18px; display: block; }

        .bili-cmt-title-area { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
        .bili-cmt-title-area h3 {
            margin: 0;
            font-size: 15px;
            font-weight: 600;
            line-height: 20px;
            letter-spacing: -0.01em;
            color: var(--bce-text-1);
            display: flex;
            align-items: center;
            gap: 6px;
        }
        .bili-cmt-ver {
            font-size: 11px;
            font-weight: 500;
            line-height: 16px;
            padding: 0 6px;
            border-radius: 999px;
            background: var(--bce-fill-2);
            color: var(--bce-text-3);
            font-variant-numeric: tabular-nums;
        }
        .bili-cmt-subtitle {
            font-size: 12px;
            line-height: 16px;
            color: var(--bce-text-3);
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
        .bili-cmt-icon-btn {
            flex-shrink: 0;
            background: transparent;
            border: none;
            color: var(--bce-text-3);
            cursor: pointer;
            width: 30px;
            height: 30px;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 8px;
            transition: background-color 160ms var(--bce-ease-out), color 160ms var(--bce-ease-out), transform 140ms var(--bce-ease-out);
            outline: none;
            padding: 0;
        }
        .bili-cmt-icon-btn:hover { color: var(--bce-text-1); background: var(--bce-fill-2); }
        .bili-cmt-icon-btn:active { background: var(--bce-line); transform: scale(0.94); }
        .bili-cmt-icon-btn:focus-visible { outline: 2px solid var(--bce-brand); outline-offset: 1px; }
        .bili-cmt-icon-btn svg { width: 16px; height: 16px; }

        /* ========== 内容区 ========== */
        .bili-cmt-body {
            position: relative;
            display: flex;
            flex-direction: column;
            gap: 16px;
            min-height: 0;
            overflow-y: auto;
            padding: 14px 18px 18px;
            box-sizing: border-box;
        }
        .bili-cmt-mode-progress .bili-cmt-tabs,
        .bili-cmt-mode-progress .bili-cmt-tab-content,
        .bili-cmt-mode-dashboard .bili-cmt-tabs,
        .bili-cmt-mode-dashboard .bili-cmt-tab-content { display: none !important; }

        /* ========== 顶部标签（B 站下划线式） ========== */
        .bili-cmt-tabs {
            display: flex;
            gap: 24px;
            border-bottom: 1px solid var(--bce-line-weak);
            margin-bottom: -2px;
        }
        .bili-cmt-tab {
            position: relative;
            padding: 2px 2px 10px;
            font-size: 14px;
            font-weight: 500;
            line-height: 20px;
            color: var(--bce-text-3);
            cursor: pointer;
            transition: color 160ms var(--bce-ease-out);
            user-select: none;
            -webkit-user-select: none;
        }
        .bili-cmt-tab:hover { color: var(--bce-text-1); }
        .bili-cmt-tab.active { color: var(--bce-text-1); font-weight: 600; }
        .bili-cmt-tab::after {
            content: "";
            position: absolute;
            left: 0;
            right: 0;
            bottom: -1px;
            height: 2px;
            border-radius: 2px;
            background: var(--bce-brand);
            transform: scaleX(0);
            transition: transform 200ms var(--bce-ease-out);
        }
        .bili-cmt-tab.active::after { transform: scaleX(1); }
        .bili-cmt-tab:focus-visible { outline: 2px solid var(--bce-brand); outline-offset: 2px; border-radius: 4px; }

        .bili-cmt-tab-content { display: none; flex-direction: column; gap: 14px; }
        .bili-cmt-tab-content.active { display: flex; }

        /* ========== 表单 ========== */
        .bili-cmt-form-group { display: flex; flex-direction: column; gap: 6px; }
        .bili-cmt-label-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
        }
        .bili-cmt-form-group label,
        .bili-cmt-label-row > label {
            font-size: 12.5px;
            font-weight: 500;
            line-height: 18px;
            color: var(--bce-text-2);
        }
        .bili-cmt-hint {
            font-size: 11.5px;
            line-height: 16px;
            color: var(--bce-text-3);
        }
        .bili-cmt-quick-fill {
            background: transparent;
            border: none;
            padding: 0;
            font-size: 12px;
            font-weight: 500;
            line-height: 16px;
            font-family: inherit;
            color: var(--bce-blue);
            cursor: pointer;
            transition: color 150ms var(--bce-ease-out);
        }
        .bili-cmt-quick-fill:hover { color: var(--bce-brand-text); }
        .bili-cmt-quick-fill:focus-visible { outline: 2px solid var(--bce-blue); outline-offset: 2px; border-radius: 2px; }
        .bili-cmt-quick-fill[hidden] { display: none; }

        .bili-cmt-input-wrap {
            position: relative;
            display: flex;
            align-items: center;
        }
        .bili-cmt-form-group input[type="text"],
        .bili-cmt-form-group input[type="number"] {
            background: var(--bce-fill-1);
            border: 1px solid var(--bce-line-weak);
            border-radius: 9px;
            padding: 0 12px;
            height: 38px;
            font-size: 13px;
            font-variant-numeric: tabular-nums;
            outline: none;
            transition: background-color 160ms var(--bce-ease-out), border-color 160ms var(--bce-ease-out), box-shadow 160ms var(--bce-ease-out);
            color: var(--bce-text-1);
            font-family: inherit;
            width: 100%;
            box-sizing: border-box;
        }
        .bili-cmt-input-wrap.has-clear input[type="text"] { padding-right: 32px; }
        .bili-cmt-input-wrap.has-unit input[type="number"] { padding-right: 32px; }
        .bili-cmt-form-group input[type="text"]:hover,
        .bili-cmt-form-group input[type="number"]:hover {
            background: var(--bce-fill-2);
            border-color: var(--bce-line);
        }
        .bili-cmt-form-group input[type="text"]:focus,
        .bili-cmt-form-group input[type="number"]:focus {
            background: var(--bce-surface);
            border-color: var(--bce-brand);
            box-shadow: 0 0 0 3px var(--bce-brand-weak);
        }
        .bili-cmt-form-group input::placeholder { color: var(--bce-text-3); opacity: 0.85; }
        /* 去掉数字输入框的上下箭头，保持与 B 站表单一致 */
        .bili-cmt-form-group input[type="number"]::-webkit-outer-spin-button,
        .bili-cmt-form-group input[type="number"]::-webkit-inner-spin-button {
            -webkit-appearance: none;
            margin: 0;
        }
        .bili-cmt-form-group input[type="number"] { -moz-appearance: textfield; appearance: textfield; }

        .bili-cmt-input-unit {
            position: absolute;
            right: 11px;
            font-size: 12px;
            color: var(--bce-text-3);
            pointer-events: none;
            user-select: none;
        }
        .bili-cmt-input-clear {
            position: absolute;
            right: 7px;
            width: 22px;
            height: 22px;
            border: none;
            border-radius: 6px;
            background: transparent;
            color: var(--bce-text-3);
            display: none;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            padding: 0;
            transition: background-color 150ms var(--bce-ease-out), color 150ms var(--bce-ease-out);
        }
        .bili-cmt-input-wrap.has-value .bili-cmt-input-clear { display: flex; }
        .bili-cmt-input-clear:hover { background: var(--bce-fill-2); color: var(--bce-text-1); }
        .bili-cmt-input-clear svg { width: 12px; height: 12px; }

        .bili-cmt-shake { animation: bceShake 0.4s ease; border-color: var(--bce-red) !important; box-shadow: 0 0 0 3px var(--bce-red-weak) !important; }
        @keyframes bceShake {
            0%, 100% { transform: translateX(0); }
            25% { transform: translateX(-4px); }
            75% { transform: translateX(4px); }
        }

        .bili-cmt-form-row { display: flex; gap: 12px; }
        .bili-cmt-form-group.half { flex: 1; width: 50%; min-width: 0; }

        /* ========== 分段选择器 ========== */
        .bili-cmt-segmented {
            display: flex;
            background: var(--bce-fill-2);
            border-radius: 9px;
            padding: 3px;
            gap: 2px;
        }
        .bili-cmt-segment-item { flex: 1; position: relative; cursor: pointer; text-align: center; min-width: 0; }
        .bili-cmt-segment-item input { position: absolute; opacity: 0; width: 0; height: 0; }
        .bili-cmt-segment-item span {
            display: block;
            padding: 7px 8px;
            font-size: 13px;
            font-weight: 500;
            line-height: 18px;
            color: var(--bce-text-2);
            border-radius: 7px;
            transition: background-color 160ms var(--bce-ease-out), color 160ms var(--bce-ease-out), box-shadow 160ms var(--bce-ease-out);
            user-select: none;
            -webkit-user-select: none;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        .bili-cmt-segment-item span:hover { color: var(--bce-text-1); }
        .bili-cmt-segment-item input:checked + span {
            background: var(--bce-seg-active);
            color: var(--bce-brand-text);
            font-weight: 600;
            box-shadow: var(--bce-shadow-sm);
        }
        .bili-cmt-segment-item input:focus-visible + span { outline: 2px solid var(--bce-brand); outline-offset: -1px; }

        /* ========== 开关卡片（原复选框语义保留） ========== */
        .bili-cmt-switch-card {
            background: var(--bce-fill-1);
            border: 1px solid var(--bce-line-weak);
            border-radius: 10px;
            padding: 10px 12px;
            transition: border-color 160ms var(--bce-ease-out), background-color 160ms var(--bce-ease-out);
        }
        .bili-cmt-switch-card:hover { border-color: var(--bce-line); }
        .bili-cmt-checkbox-label {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            cursor: pointer;
            user-select: none;
            -webkit-user-select: none;
            position: relative;
        }
        .bili-cmt-switch-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
        .bili-cmt-switch-title { font-size: 13px; font-weight: 500; line-height: 18px; color: var(--bce-text-1); }
        .bili-cmt-switch-desc { font-size: 11.5px; line-height: 16px; color: var(--bce-text-3); }
        .bili-cmt-checkbox-label input {
            position: absolute;
            opacity: 0;
            width: 1px;
            height: 1px;
            margin: 0;
            pointer-events: none;
        }
        .bili-cmt-switch-track {
            position: relative;
            width: 36px;
            height: 20px;
            border-radius: 999px;
            background: var(--bce-line);
            flex-shrink: 0;
            transition: background-color 180ms var(--bce-ease-out);
        }
        .bili-cmt-switch-track::after {
            content: "";
            position: absolute;
            top: 2px;
            left: 2px;
            width: 16px;
            height: 16px;
            border-radius: 50%;
            background: #ffffff;
            box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
            transition: transform 180ms var(--bce-ease-out);
        }
        .bili-cmt-checkbox-label input:checked + .bili-cmt-switch-track { background: var(--bce-brand); }
        .bili-cmt-checkbox-label input:checked + .bili-cmt-switch-track::after { transform: translateX(16px); }
        .bili-cmt-checkbox-label input:focus-visible + .bili-cmt-switch-track { outline: 2px solid var(--bce-brand); outline-offset: 2px; }

        /* ========== 按钮 ========== */
        .bili-cmt-btn {
            border: none;
            border-radius: 10px;
            height: 42px;
            padding: 0 20px;
            font-size: 14px;
            font-weight: 600;
            line-height: 1;
            font-family: inherit;
            cursor: pointer;
            transition: background-color 160ms var(--bce-ease-out), color 160ms var(--bce-ease-out), border-color 160ms var(--bce-ease-out), box-shadow 160ms var(--bce-ease-out), transform 140ms var(--bce-ease-out);
            text-align: center;
            outline: none;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 7px;
            box-sizing: border-box;
        }
        .bili-cmt-btn:focus-visible { outline: 2px solid var(--bce-blue); outline-offset: 2px; }
        .bili-cmt-btn:disabled { opacity: 0.55; cursor: not-allowed; pointer-events: none; }
        .bili-cmt-btn.primary {
            background: var(--bce-brand);
            color: #fff;
            width: 100%;
            margin-top: 2px;
            box-shadow: var(--bce-brand-shadow);
        }
        .bili-cmt-btn.primary:hover { background: var(--bce-brand-hover); }
        .bili-cmt-btn.primary:active { background: var(--bce-brand-active); transform: scale(0.985); }
        .bili-cmt-btn svg { width: 16px; height: 16px; flex-shrink: 0; }
        .bili-cmt-btn.danger {
            background: transparent;
            color: var(--bce-red);
            border: 1px solid var(--bce-line);
            width: 100%;
        }
        .bili-cmt-btn.danger:hover { background: var(--bce-red-weak); border-color: var(--bce-red); }
        .bili-cmt-btn.danger:active { transform: scale(0.985); }
        .bili-cmt-btn-text {
            background: var(--bce-fill-1);
            border: 1px solid var(--bce-line-weak);
            border-radius: 7px;
            color: var(--bce-text-2);
            font-size: 12px;
            font-weight: 500;
            font-family: inherit;
            cursor: pointer;
            outline: none;
            padding: 5px 10px;
            line-height: 16px;
            display: inline-flex;
            align-items: center;
            gap: 4px;
            transition: background-color 150ms var(--bce-ease-out), color 150ms var(--bce-ease-out), border-color 150ms var(--bce-ease-out), transform 140ms var(--bce-ease-out);
        }
        .bili-cmt-btn-text svg { width: 13px; height: 13px; flex-shrink: 0; }
        .bili-cmt-btn-text:hover { color: var(--bce-text-1); background: var(--bce-fill-2); border-color: var(--bce-line); }
        .bili-cmt-btn-text:active { transform: scale(0.97); }
        .bili-cmt-btn-text:focus-visible { outline: 2px solid var(--bce-blue); outline-offset: 2px; }

        /* ========== 进度视图 ========== */
        .bili-cmt-progress-panel { display: none; flex-direction: column; gap: 14px; }
        .bili-cmt-progress-card {
            background: var(--bce-fill-1);
            border: 1px solid var(--bce-line-weak);
            border-radius: 12px;
            padding: 14px;
            display: flex;
            flex-direction: column;
            gap: 12px;
        }
        .bili-cmt-progress-header { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
        .bili-cmt-progress-title-wrap { display: flex; align-items: center; gap: 8px; min-width: 0; }
        .bili-cmt-live-dot {
            width: 8px;
            height: 8px;
            border-radius: 50%;
            background: var(--bce-brand);
            flex-shrink: 0;
            animation: bcePulse 1.4s ease-in-out infinite;
        }
        .bili-cmt-progress-header h4 {
            margin: 0;
            font-size: 14px;
            font-weight: 600;
            line-height: 20px;
            color: var(--bce-text-1);
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
        #progress-percent {
            font-size: 22px;
            font-weight: 700;
            line-height: 26px;
            color: var(--bce-text-1);
            font-variant-numeric: tabular-nums;
            flex-shrink: 0;
        }
        .bili-cmt-progress-bar-container {
            background: var(--bce-fill-2);
            height: 8px;
            border-radius: 999px;
            overflow: hidden;
        }
        .bili-cmt-progress-bar-fill {
            position: relative;
            background: var(--bce-brand);
            height: 100%;
            border-radius: 999px;
            width: 0%;
            overflow: hidden;
            transition: width 280ms var(--bce-ease-out);
        }
        .bili-cmt-progress-bar-fill::after {
            content: "";
            position: absolute;
            inset: 0;
            background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.35), transparent);
            animation: bceProgressSheen 1.8s ease-in-out infinite;
        }
        @keyframes bceProgressSheen {
            0% { transform: translateX(-100%); }
            100% { transform: translateX(100%); }
        }
        /* 分母不可靠时的不确定进度：滑动光条，避免显示错误的百分比 */
        .bili-cmt-progress-bar-fill.indeterminate {
            width: 34% !important;
            background: linear-gradient(90deg, transparent, var(--bce-brand), transparent);
            animation: bce-progress-slide 1.4s ease-in-out infinite;
        }
        .bili-cmt-progress-bar-fill.indeterminate::after { display: none; }
        @keyframes bce-progress-slide {
            0% { transform: translateX(-110%); }
            100% { transform: translateX(330%); }
        }
        .bili-cmt-stats-summary {
            display: flex;
            align-items: center;
            gap: 12px;
            font-size: 12px;
            line-height: 18px;
            color: var(--bce-text-2);
            flex-wrap: wrap;
        }
        .bili-cmt-badge {
            display: inline-block;
            min-width: 22px;
            padding: 1px 8px;
            border-radius: 999px;
            background: var(--bce-brand-weak);
            color: var(--bce-brand-text);
            font-size: 12px;
            font-weight: 600;
            font-variant-numeric: tabular-nums;
            text-align: center;
        }
        #progress-speed { margin-left: auto; color: var(--bce-text-3); font-variant-numeric: tabular-nums; }

        .bili-cmt-console-box {
            background: var(--bce-fill-1);
            border: 1px solid var(--bce-line-weak);
            border-radius: 10px;
            overflow: hidden;
            display: flex;
            flex-direction: column;
        }
        .bili-cmt-console-bar {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 7px 12px;
            border-bottom: 1px solid var(--bce-line-weak);
            font-size: 11.5px;
            font-weight: 500;
            color: var(--bce-text-3);
        }
        .bili-cmt-console-copy {
            background: transparent;
            border: none;
            padding: 2px 6px;
            border-radius: 5px;
            color: var(--bce-text-3);
            font-size: 11.5px;
            font-family: inherit;
            cursor: pointer;
            transition: background-color 150ms var(--bce-ease-out), color 150ms var(--bce-ease-out);
        }
        .bili-cmt-console-copy:hover { background: var(--bce-fill-2); color: var(--bce-text-1); }
        .bili-cmt-console {
            background: transparent;
            padding: 10px 12px;
            font-family: Menlo, Monaco, Consolas, "Courier New", monospace;
            font-size: 12px;
            line-height: 1.6;
            flex-grow: 1;
            overflow-y: auto;
            display: flex;
            flex-direction: column;
            gap: 3px;
            text-align: left;
            min-height: 168px;
            max-height: 220px;
            box-sizing: border-box;
            color: var(--bce-text-2);
        }
        .log-line { word-break: break-word; }
        .log-line.info { color: var(--bce-text-2); }
        .log-line.success { color: var(--bce-green); }
        .log-line.error { color: var(--bce-red); }
        .log-line.warn { color: var(--bce-orange); }

        /* ========== 数据看板 ========== */
        .bili-cmt-dashboard { display: none; flex-direction: column; gap: 11px; }
        .dashboard-header { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
        .dashboard-header h4 {
            margin: 0;
            font-size: 14px;
            font-weight: 600;
            line-height: 20px;
            color: var(--bce-text-1);
        }
        .dash-duration {
            display: flex;
            align-items: center;
            gap: 8px;
            font-size: 12.5px;
            line-height: 18px;
            color: var(--bce-green);
            padding: 9px 12px;
            background: var(--bce-green-weak);
            border-radius: 9px;
            font-weight: 500;
        }
        .dash-duration.is-incomplete {
            color: var(--bce-orange);
            background: var(--bce-orange-weak);
        }
        .dash-duration svg { width: 15px; height: 15px; flex-shrink: 0; }
        .dash-duration span { color: inherit; font-weight: 700; font-variant-numeric: tabular-nums; }

        .dashboard-summary-cards { display: flex; gap: 8px; }
        .summary-card {
            flex: 1;
            min-width: 0;
            background: var(--bce-fill-1);
            border: 1px solid var(--bce-line-weak);
            border-radius: 10px;
            padding: 10px 8px;
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 2px;
        }
        .summary-card:first-child { border-color: var(--bce-brand-weak); background: var(--bce-brand-weak); }
        .card-num {
            font-size: 21px;
            font-weight: 700;
            line-height: 25px;
            color: var(--bce-text-1);
            font-variant-numeric: tabular-nums;
            max-width: 100%;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        .summary-card:first-child .card-num { color: var(--bce-brand-text); }
        .card-label { font-size: 12px; line-height: 16px; color: var(--bce-text-3); }

        .dashboard-charts { display: flex; flex-direction: column; gap: 8px; }
        .chart-section {
            background: var(--bce-surface);
            border: 1px solid var(--bce-line);
            border-radius: 10px;
            padding: 10px 13px;
            display: flex;
            flex-direction: column;
            gap: 8px;
        }
        .chart-section-head {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
        }
        .chart-section h5 {
            margin: 0;
            font-size: 13px;
            font-weight: 600;
            line-height: 18px;
            color: var(--bce-text-1);
            text-align: left;
        }
        .chart-section-note {
            font-size: 11.5px;
            color: var(--bce-text-3);
            font-variant-numeric: tabular-nums;
        }
        .chart-container { display: flex; flex-direction: column; gap: 6px; }
        .chart-empty {
            font-size: 12px;
            line-height: 18px;
            color: var(--bce-text-3);
            text-align: center;
            padding: 12px 0;
        }
        .chart-bar-row {
            display: flex;
            align-items: center;
            gap: 8px;
            font-size: 12px;
            line-height: 16px;
            padding: 2px 4px;
            margin: 0 -4px;
            border-radius: 6px;
            transition: background-color 140ms var(--bce-ease-out);
        }
        .chart-bar-row:hover { background: var(--bce-fill-1); }
        .chart-rank {
            width: 18px;
            height: 18px;
            border-radius: 5px;
            background: var(--bce-fill-2);
            color: var(--bce-text-3);
            font-size: 11px;
            font-weight: 600;
            font-variant-numeric: tabular-nums;
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
        }
        .chart-rank.top-1 { background: var(--bce-brand-weak); color: var(--bce-brand-text); }
        .chart-bar-label {
            width: 52px;
            flex-shrink: 0;
            text-overflow: ellipsis;
            overflow: hidden;
            white-space: nowrap;
            text-align: left;
            color: var(--bce-text-1);
            font-weight: 500;
        }
        .chart-bar-bg {
            flex-grow: 1;
            background: var(--bce-fill-2);
            height: 7px;
            border-radius: 999px;
            overflow: hidden;
            position: relative;
        }
        .chart-bar-fill {
            background: var(--bce-brand);
            height: 100%;
            border-radius: 999px;
            width: 0%;
            transition: width 420ms var(--bce-ease-out);
        }
        .chart-bar-row.rank-2 .chart-bar-fill { opacity: 0.85; }
        .chart-bar-row.rank-3 .chart-bar-fill { opacity: 0.72; }
        .chart-bar-row.rank-4 .chart-bar-fill { opacity: 0.58; }
        .chart-bar-row.rank-5 .chart-bar-fill { opacity: 0.46; }
        .chart-bar-val {
            width: 82px;
            flex-shrink: 0;
            text-align: right;
            color: var(--bce-text-3);
            font-variant-numeric: tabular-nums;
        }

        .level-stats-container { display: flex; flex-direction: column; gap: 6px; width: 100%; }
        .level-row { display: flex; align-items: center; gap: 10px; font-size: 12px; line-height: 16px; }
        .level-label {
            width: 32px;
            flex-shrink: 0;
            font-size: 10.5px;
            font-weight: 600;
            padding: 2px 0;
            border-radius: 5px;
            text-align: center;
            color: #fff;
            font-family: "PingFang SC", "HarmonyOS Sans SC", "Microsoft YaHei", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
            letter-spacing: 0.02em;
        }
        .level-label.lv1 { background: #adb2b9; }
        .level-label.lv2 { background: #56c288; }
        .level-label.lv3 { background: #3bb4e8; }
        .level-label.lv4 { background: #f59b38; }
        .level-label.lv5 { background: #ff7a4d; }
        .level-label.lv6 { background: #fb7299; }
        .level-bar-bg {
            flex-grow: 1;
            background: var(--bce-fill-2);
            height: 7px;
            border-radius: 999px;
            overflow: hidden;
            min-width: 0;
        }
        .level-bar-fill { height: 100%; border-radius: 999px; transition: width 420ms var(--bce-ease-out); }
        .level-bar-fill.lv1 { background: #adb2b9; }
        .level-bar-fill.lv2 { background: #56c288; }
        .level-bar-fill.lv3 { background: #3bb4e8; }
        .level-bar-fill.lv4 { background: #f59b38; }
        .level-bar-fill.lv5 { background: #ff7a4d; }
        .level-bar-fill.lv6 { background: #fb7299; }
        .level-val {
            width: 82px;
            flex-shrink: 0;
            text-align: right;
            color: var(--bce-text-3);
            font-variant-numeric: tabular-nums;
            white-space: nowrap;
        }

        .gender-ratio-bar {
            display: flex;
            width: 100%;
            height: 8px;
            border-radius: 999px;
            overflow: hidden;
            gap: 2px;
            background: var(--bce-fill-2);
        }
        .gender-ratio-seg { height: 100%; min-width: 0; transition: width 420ms var(--bce-ease-out); }
        .gender-ratio-seg.male { background: #00aeec; }
        .gender-ratio-seg.female { background: #fb7299; }
        .gender-ratio-seg.secret { background: #9499a0; }

        .gender-stats-container {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 8px;
            width: 100%;
        }
        .gender-item {
            flex: 1;
            min-width: 0;
            display: flex;
            align-items: center;
            gap: 8px;
            padding: 8px 10px;
            border-radius: 8px;
            background: var(--bce-fill-1);
            font-size: 12px;
            line-height: 16px;
        }
        .g-icon {
            width: 28px;
            height: 28px;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
        }
        .gender-item.male .g-icon { background: rgba(0, 174, 236, 0.12); color: var(--bce-blue); }
        .gender-item.female .g-icon { background: var(--bce-brand-weak); color: var(--bce-brand-text); }
        .gender-item.secret .g-icon { background: var(--bce-fill-2); color: var(--bce-text-3); }
        .gender-item .g-svg { stroke: currentColor; display: block; width: 15px; height: 15px; }
        .gender-item .g-meta { display: flex; flex-direction: column; min-width: 0; }
        .gender-item .g-pct-row { display: flex; align-items: baseline; gap: 4px; }
        .gender-item .g-label { color: var(--bce-text-2); font-weight: 500; font-size: 11.5px; }
        .gender-item .g-pct {
            font-size: 14px;
            font-weight: 700;
            line-height: 18px;
            color: var(--bce-text-1);
            font-variant-numeric: tabular-nums;
        }
        .gender-item .g-count { font-size: 11px; color: var(--bce-text-3); font-variant-numeric: tabular-nums; }
        .dashboard-footer { margin-top: 2px; }

        /* ========== 评论目标类型徽标与标签组 ========== */
        .bili-cmt-label-group {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            min-width: 0;
        }
        .bili-cmt-label-group > label {
            font-size: 12.5px;
            font-weight: 500;
            line-height: 18px;
            color: var(--bce-text-2);
        }
        .bili-cmt-target-pill {
            display: inline-flex;
            align-items: center;
            height: 18px;
            padding: 0 7px;
            border-radius: 999px;
            background: var(--bce-brand-weak);
            color: var(--bce-brand-text);
            font-size: 11px;
            font-weight: 600;
            line-height: 1;
            white-space: nowrap;
        }
        .bili-cmt-target-pill[hidden] { display: none; }

        /* ========== 评论区头部内置入口（旧版 Light DOM 兜底） ========== */
        .bili-cmt-comment-entry {
            margin-left: auto;
            display: inline-flex;
            align-items: center;
            gap: 5px;
            height: 28px;
            padding: 0 10px;
            border: none;
            border-radius: 6px;
            background: #f1f2f3;
            color: #61666d;
            font-size: 13px;
            font-weight: 500;
            line-height: 1;
            font-family: "PingFang SC", "HarmonyOS Sans SC", "Microsoft YaHei", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
            cursor: pointer;
            user-select: none;
            -webkit-user-select: none;
            white-space: nowrap;
            transition: color 160ms cubic-bezier(0.23, 1, 0.32, 1), background-color 160ms cubic-bezier(0.23, 1, 0.32, 1), transform 140ms cubic-bezier(0.23, 1, 0.32, 1);
        }
        .bili-cmt-comment-entry:hover {
            color: #d63b6b;
            background: rgba(251, 114, 153, 0.11);
        }
        .bili-cmt-comment-entry:active { transform: scale(0.96); }
        .bili-cmt-comment-entry:focus-visible { outline: 2px solid #fb7299; outline-offset: 2px; }
        .bili-cmt-comment-entry svg { width: 15px; height: 15px; display: block; flex-shrink: 0; }
        .bili-cmt-comment-entry.is-exporting { color: #d63b6b; background: rgba(251, 114, 153, 0.14); }
        .bili-cmt-comment-entry.bili-cmt-dark { background: #2a2c31; color: #a2a7ae; }
        .bili-cmt-comment-entry.bili-cmt-dark:hover { color: #ff85ad; background: rgba(251, 114, 153, 0.16); }
        .bili-cmt-comment-entry.bili-cmt-dark.is-exporting { color: #ff85ad; background: rgba(251, 114, 153, 0.2); }
        .bili-cmt-comment-entry.bili-cmt-comment-entry-legacy { float: right; margin-left: 12px; margin-top: 4px; }

        /* ========== 降低动效偏好 ========== */
        @media (prefers-reduced-motion: reduce) {
            .bili-cmt-panel,
            .bili-cmt-toast,
            .bili-cmt-progress-bar-fill,
            .bili-cmt-progress-bar-fill::after,
            .bili-cmt-live-dot,
            .bili-cmt-entry.is-exporting::after,
            .bili-cmt-entry-space.is-exporting::after,
            .bili-cmt-entry-bangumi.is-exporting::after,
            .bili-cmt-tab::after,
            .bili-cmt-switch-track,
            .bili-cmt-switch-track::after,
            .chart-bar-fill,
            .level-bar-fill,
            .gender-ratio-seg { transition: none !important; animation: none !important; }
            .bili-cmt-progress-bar-fill.indeterminate { width: 100% !important; opacity: 0.5; }
        }
    `;

    const BCE_SHADOW_CSS = `
        .bce-comment-entry {
            margin-left: auto;
            display: inline-flex;
            align-items: center;
            gap: 5px;
            height: 28px;
            padding: 0 10px;
            border: none;
            border-radius: 6px;
            background: transparent;
            color: var(--text2, #61666d);
            font-size: 13px;
            font-weight: 500;
            line-height: 1;
            font-family: "PingFang SC", "HarmonyOS Sans SC", "Microsoft YaHei", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
            cursor: pointer;
            user-select: none;
            -webkit-user-select: none;
            white-space: nowrap;
            flex-shrink: 0;
            transition: color 160ms cubic-bezier(0.23, 1, 0.32, 1), background-color 160ms cubic-bezier(0.23, 1, 0.32, 1), transform 140ms cubic-bezier(0.23, 1, 0.32, 1);
        }
        .bce-comment-entry:hover {
            color: var(--brand_pink, #fb7299);
            background: rgba(251, 114, 153, 0.1);
        }
        .bce-comment-entry:active { transform: scale(0.96); }
        .bce-comment-entry:focus-visible { outline: 2px solid var(--brand_pink, #fb7299); outline-offset: 2px; }
        .bce-comment-entry svg { width: 15px; height: 15px; display: block; flex-shrink: 0; }
        .bce-comment-entry.is-exporting {
            color: #d63b6b;
            background: rgba(251, 114, 153, 0.12);
        }

        /* 已有页面主工具栏入口时（视频 / 番剧 / 图文详情），评论区头部保持极简安静 */
        .bce-comment-entry.bce-variant-ghost {
            height: 26px;
            padding: 0 8px;
            background: transparent;
            color: var(--text3, #9499a0);
            font-size: 13px;
            gap: 5px;
        }
        .bce-comment-entry.bce-variant-ghost:hover {
            color: var(--brand_pink, #fb7299);
            background: rgba(251, 114, 153, 0.08);
        }

        /* 动态流卡片内部评论区：紧凑轻胶囊 */
        .bce-comment-entry.bce-variant-compact {
            height: 24px;
            padding: 0 8px;
            border-radius: 999px;
            background: rgba(148, 153, 160, 0.12);
            color: var(--text2, #61666d);
            font-size: 12px;
            gap: 4px;
        }
        .bce-comment-entry.bce-variant-compact svg { width: 13px; height: 13px; }
        .bce-comment-entry.bce-variant-compact:hover {
            color: var(--brand_pink, #fb7299);
            background: rgba(251, 114, 153, 0.12);
        }

        /* 无侧边/工具栏入口的独立页面（如老专栏 / 音频 / 话题等）：柔和无边框底色 */
        .bce-comment-entry.bce-variant-soft {
            height: 28px;
            padding: 0 10px;
            border-radius: 6px;
            background: var(--bg2, #f1f2f3);
            color: var(--text2, #61666d);
            font-size: 13px;
            gap: 5px;
        }
        .bce-comment-entry.bce-variant-soft:hover {
            color: var(--brand_pink, #fb7299);
            background: rgba(251, 114, 153, 0.11);
        }

        .bce-comment-entry.bce-dark { color: #a2a7ae; }
        .bce-comment-entry.bce-dark.bce-variant-ghost { color: #868c95; background: transparent; }
        .bce-comment-entry.bce-dark.bce-variant-compact { background: rgba(255, 255, 255, 0.08); color: #a2a7ae; }
        .bce-comment-entry.bce-dark.bce-variant-soft { background: #2a2c31; color: #a2a7ae; }
        .bce-comment-entry.bce-dark:hover {
            color: #ff85ad;
            background: rgba(251, 114, 153, 0.14);
        }
        .bce-comment-entry.bce-dark.is-exporting {
            color: #ff85ad;
            background: rgba(251, 114, 153, 0.18);
        }
    `;

    // ---------- src/utils/crypto.js ----------
    // ==========================================
    // 1. MD5 Hashing Algorithm (Pure JS)
    // ==========================================
    function md5(string) {
        function RotateLeft(lValue, iShiftBits) {
            return (lValue << iShiftBits) | (lValue >>> (32 - iShiftBits));
        }
        function AddUnsigned(lX, lY) {
            var lX4, lY4, lX8, lY8, lResult;
            lX8 = (lX & 0x80000000);
            lY8 = (lY & 0x80000000);
            lX4 = (lX & 0x40000000);
            lY4 = (lY & 0x40000000);
            lResult = (lX & 0x3FFFFFFF) + (lY & 0x3FFFFFFF);
            if (lX4 & lY4) {
                return (lResult ^ 0x80000000 ^ lX8 ^ lY8);
            }
            if (lX4 | lY4) {
                if (lResult & 0x40000000) {
                    return (lResult ^ 0xC0000000 ^ lX8 ^ lY8);
                } else {
                    return (lResult ^ 0x40000000 ^ lX8 ^ lY8);
                }
            } else {
                return (lResult ^ lX8 ^ lY8);
            }
        }
        function F(x, y, z) { return (x & y) | ((~x) & z); }
        function G(x, y, z) { return (x & z) | (y & (~z)); }
        function H(x, y, z) { return (x ^ y ^ z); }
        function I(x, y, z) { return (y ^ (x | (~z))); }
        function FF(a, b, c, d, x, s, ac) {
            a = AddUnsigned(a, AddUnsigned(AddUnsigned(F(b, c, d), x), ac));
            return AddUnsigned(RotateLeft(a, s), b);
        }
        function GG(a, b, c, d, x, s, ac) {
            a = AddUnsigned(a, AddUnsigned(AddUnsigned(G(b, c, d), x), ac));
            return AddUnsigned(RotateLeft(a, s), b);
        }
        function HH(a, b, c, d, x, s, ac) {
            a = AddUnsigned(a, AddUnsigned(AddUnsigned(H(b, c, d), x), ac));
            return AddUnsigned(RotateLeft(a, s), b);
        }
        function II(a, b, c, d, x, s, ac) {
            a = AddUnsigned(a, AddUnsigned(AddUnsigned(I(b, c, d), x), ac));
            return AddUnsigned(RotateLeft(a, s), b);
        }
        function ConvertToWordArray(string) {
            var lWordCount;
            var lMessageLength = string.length;
            var lNumberOfWords_temp1 = lMessageLength + 8;
            var lNumberOfWords_temp2 = (lMessageLength + 8) - ((lMessageLength + 8) % 64);
            var lNumberOfWords = (lNumberOfWords_temp2 / 64 + 1) * 16;
            var lWordArray = Array(lNumberOfWords);
            var lBytePosition = 0;
            var lByteCount = 0;
            while (lByteCount < lMessageLength) {
                lWordCount = (lByteCount - (lByteCount % 4)) / 4;
                lBytePosition = (lByteCount % 4) * 8;
                lWordArray[lWordCount] = (lWordArray[lWordCount] | (string.charCodeAt(lByteCount) << lBytePosition));
                lByteCount++;
            }
            lWordCount = (lByteCount - (lByteCount % 4)) / 4;
            lBytePosition = (lByteCount % 4) * 8;
            lWordArray[lWordCount] = lWordArray[lWordCount] | (0x80 << lBytePosition);
            lWordArray[lNumberOfWords - 2] = lMessageLength << 3;
            lWordArray[lNumberOfWords - 1] = lMessageLength >>> 29;
            return lWordArray;
        }
        function WordToHex(lValue) {
            var WordToHexValue = "", WordToHexValue_temp = "", lByte, lCount;
            for (lCount = 0; lCount <= 3; lCount++) {
                lByte = (lValue >>> (lCount * 8)) & 255;
                WordToHexValue_temp = "0" + lByte.toString(16);
                WordToHexValue = WordToHexValue + WordToHexValue_temp.substr(WordToHexValue_temp.length - 2, 2);
            }
            return WordToHexValue;
        }
        function Utf8Encode(string) {
            string = string.replace(/\r\n/g, "\n");
            var utftext = "";
            for (var n = 0; n < string.length; n++) {
                var c = string.charCodeAt(n);
                if (c < 128) {
                    utftext += String.fromCharCode(c);
                } else if ((c > 127) && (c < 2048)) {
                    utftext += String.fromCharCode((c >> 6) | 192);
                    utftext += String.fromCharCode((c & 63) | 128);
                } else {
                    utftext += String.fromCharCode((c >> 12) | 224);
                    utftext += String.fromCharCode(((c >> 6) & 63) | 128);
                    utftext += String.fromCharCode((c & 63) | 128);
                }
            }
            return utftext;
        }
        var x = Array();
        var k, AA, BB, CC, DD, a, b, c, d;
        var S11 = 7, S12 = 12, S13 = 17, S14 = 22;
        var S21 = 5, S22 = 9, S23 = 14, S24 = 20;
        var S31 = 4, S32 = 11, S33 = 16, S34 = 23;
        var S41 = 6, S42 = 10, S43 = 15, S44 = 21;
        string = Utf8Encode(string);
        x = ConvertToWordArray(string);
        a = 0x67452301; b = 0xEFCDAB89; c = 0x98BADCFE; d = 0x10325476;
        for (k = 0; k < x.length; k += 16) {
            AA = a; BB = b; CC = c; DD = d;
            a = FF(a, b, c, d, x[k + 0], S11, 0xD76AA478);
            d = FF(d, a, b, c, x[k + 1], S12, 0xE8C7B756);
            c = FF(c, d, a, b, x[k + 2], S13, 0x242070DB);
            b = FF(b, c, d, a, x[k + 3], S14, 0xC1BDCEEE);
            a = FF(a, b, c, d, x[k + 4], S11, 0xF57C0FAF);
            d = FF(d, a, b, c, x[k + 5], S12, 0x4787C62A);
            c = FF(c, d, a, b, x[k + 6], S13, 0xA8304613);
            b = FF(b, c, d, a, x[k + 7], S14, 0xFD469501);
            a = FF(a, b, c, d, x[k + 8], S11, 0x698098D8);
            d = FF(d, a, b, c, x[k + 9], S12, 0x8B44F7AF);
            c = FF(c, d, a, b, x[k + 10], S13, 0xFFFF5BB1);
            b = FF(b, c, d, a, x[k + 11], S14, 0x895CD7BE);
            a = FF(a, b, c, d, x[k + 12], S11, 0x6B901122);
            d = FF(d, a, b, c, x[k + 13], S12, 0xFD987193);
            c = FF(c, d, a, b, x[k + 14], S13, 0xA679438E);
            b = FF(b, c, d, a, x[k + 15], S14, 0x49B40821);
            a = GG(a, b, c, d, x[k + 1], S21, 0xF61E2562);
            d = GG(d, a, b, c, x[k + 6], S22, 0xC040B340);
            c = GG(c, d, a, b, x[k + 11], S23, 0x265E5A51);
            b = GG(b, c, d, a, x[k + 0], S24, 0xE9B6C7AA);
            a = GG(a, b, c, d, x[k + 5], S21, 0xD62F105D);
            d = GG(d, a, b, c, x[k + 10], S22, 0x2441453);
            c = GG(c, d, a, b, x[k + 15], S23, 0xD8A1E681);
            b = GG(b, c, d, a, x[k + 4], S24, 0xE7D3FBC8);
            a = GG(a, b, c, d, x[k + 9], S21, 0x21E1CDE6);
            d = GG(d, a, b, c, x[k + 14], S22, 0xC33707D6);
            c = GG(c, d, a, b, x[k + 3], S23, 0xF4D50D87);
            b = GG(b, c, d, a, x[k + 8], S24, 0x455A14ED);
            a = GG(a, b, c, d, x[k + 13], S21, 0xA9E3E905);
            d = GG(d, a, b, c, x[k + 2], S22, 0xFCEFA3F8);
            c = GG(c, d, a, b, x[k + 7], S23, 0x676F02D9);
            b = GG(b, c, d, a, x[k + 12], S24, 0x8D2A4C8A);
            a = HH(a, b, c, d, x[k + 5], S31, 0xFFFA3942);
            d = HH(d, a, b, c, x[k + 8], S32, 0x8771F681);
            c = HH(c, d, a, b, x[k + 11], S33, 0x6D9D6122);
            b = HH(b, c, d, a, x[k + 14], S34, 0xFDE5380C);
            a = HH(a, b, c, d, x[k + 1], S31, 0xA4BEEA44);
            d = HH(d, a, b, c, x[k + 4], S32, 0x4BDECFA9);
            c = HH(c, d, a, b, x[k + 7], S33, 0xF6BB4B60);
            b = HH(b, c, d, a, x[k + 10], S34, 0xBEBFBC70);
            a = HH(a, b, c, d, x[k + 13], S31, 0x289B7EC6);
            d = HH(d, a, b, c, x[k + 0], S32, 0xEAA127FA);
            c = HH(c, d, a, b, x[k + 3], S33, 0xD4EF3085);
            b = HH(b, c, d, a, x[k + 6], S34, 0x4881d05);
            a = HH(a, b, c, d, x[k + 9], S31, 0xD9D4D039);
            d = HH(d, a, b, c, x[k + 12], S32, 0xE6DB99E5);
            c = HH(c, d, a, b, x[k + 15], S33, 0x1FA27CF8);
            b = HH(b, c, d, a, x[k + 2], S34, 0xC4AC5665);
            a = II(a, b, c, d, x[k + 0], S41, 0xF4292244);
            d = II(d, a, b, c, x[k + 7], S42, 0x432AFF97);
            c = II(c, d, a, b, x[k + 14], S43, 0xAB9423A7);
            b = II(b, c, d, a, x[k + 5], S44, 0xFC93A039);
            a = II(a, b, c, d, x[k + 12], S41, 0x655B59C3);
            d = II(d, a, b, c, x[k + 3], S42, 0x8F0CCC92);
            c = II(c, d, a, b, x[k + 10], S43, 0xFFEFF47D);
            b = II(b, c, d, a, x[k + 1], S44, 0x85845DD1);
            a = II(a, b, c, d, x[k + 8], S41, 0x6FA87E4F);
            d = II(d, a, b, c, x[k + 15], S42, 0xFE2CE6E0);
            c = II(c, d, a, b, x[k + 6], S43, 0xA3014314);
            b = II(b, c, d, a, x[k + 13], S44, 0x4E0811A1);
            a = II(a, b, c, d, x[k + 4], S41, 0xF7537E82);
            d = II(d, a, b, c, x[k + 11], S42, 0xBD3AF235);
            c = II(c, d, a, b, x[k + 2], S43, 0x2AD7D2BB);
            b = II(b, c, d, a, x[k + 9], S44, 0xEB86D391);
            a = AddUnsigned(a, AA);
            b = AddUnsigned(b, BB);
            c = AddUnsigned(c, CC);
            d = AddUnsigned(d, DD);
        }
        var temp = WordToHex(a) + WordToHex(b) + WordToHex(c) + WordToHex(d);
        return temp.toLowerCase();
    }

    // ==========================================
    // 2. Bvid <-> Avid Converter
    // ==========================================
    const XOR_CODE = 23442827791579n;
    const MAX_CODE = 2251799813685247n;
    const CHARTS = "FcwAPNKTMug3GV5Lj7EJnHpWsx4tb8haYeviqBz6rkCy12mUSDQX9RdoZf";

    function swapString(s, x, y) {
        let arr = s.split('');
        let tmp = arr[x];
        arr[x] = arr[y];
        arr[y] = tmp;
        return arr.join('');
    }

    function bvid2avid(bvid) {
        let s = swapString(swapString(bvid, 3, 9), 4, 7);
        let bv1 = s.slice(3);
        let temp = 0n;
        for (let c of bv1) {
            let idx = BigInt(CHARTS.indexOf(c));
            temp = temp * 58n + idx;
        }
        return Number((temp & MAX_CODE) ^ XOR_CODE);
    }

    function avid2bvid(avid) {
        let arr = ["B", "V", "1", "", "", "", "", "", "", "", "", ""];
        let bvIdx = arr.length - 1;
        let temp = (BigInt(avid) | (MAX_CODE + 1n)) ^ XOR_CODE;
        while (temp > 0n) {
            let idx = Number(temp % 58n);
            arr[bvIdx] = CHARTS[idx];
            temp /= 58n;
            bvIdx--;
        }
        let raw = arr.join('');
        return swapString(swapString(raw, 3, 9), 4, 7);
    }

    // ==========================================
    // 3. Wbi Signature Generation
    // ==========================================
    const mixinKeyEncTab = [
        46, 47, 18, 2, 53, 8, 23, 32, 15, 50, 10, 31, 58, 3, 45, 35, 27, 43, 5, 49,
        33, 9, 42, 19, 29, 28, 14, 39, 12, 38, 41, 13, 37, 48, 7, 16, 24, 55, 40,
        61, 26, 17, 0, 1, 60, 51, 30, 4, 22, 25, 54, 21, 56, 59, 6, 63, 57, 62, 11,
        36, 20, 34, 44, 52
    ];

    function getMixinKey(orig) {
        let temp = [];
        mixinKeyEncTab.forEach((n) => {
            temp.push(orig[n]);
        });
        return temp.join('').slice(0, 32);
    }

    function signWbiUrl(baseUrl, params, imgKey, subKey) {
        const mixinKey = getMixinKey(imgKey + subKey);
        const wts = Math.round(Date.now() / 1000);
        const signedParams = Object.assign({}, params, { wts });
        const keys = Object.keys(signedParams).sort();
        const queryParts = [];
        for (const key of keys) {
            let val = signedParams[key].toString();
            val = val.replace(/[!'()*]/g, ''); // Filter special characters
            queryParts.push(`${encodeURIComponent(key)}=${encodeURIComponent(val)}`);
        }
        const queryStr = queryParts.join('&');
        const w_rid = md5(queryStr + mixinKey);
        return `${baseUrl}?${queryStr}&w_rid=${w_rid}`;
    }

    // ---------- src/utils/api.js ----------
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

    // ---------- src/utils/csv.js ----------
    // ==========================================
    // 6. CSV Export Utility
    // ==========================================
    // 以 = + - @ 或制表符/回车开头的字段会被 Excel/WPS 当作公式执行，加前缀单引号阻断
    const CSV_FORMULA_PREFIX = /^[=+\-@\t\r]/;

    function escapeCSVField(field) {
        if (field === null || field === undefined) {
            return '""';
        }
        let str = field.toString();
        if (CSV_FORMULA_PREFIX.test(str)) {
            str = "'" + str;
        }
        str = str.replace(/"/g, '""'); // Double quotes escaping
        return `"${str}"`;
    }

    const CSV_HEADERS = ["bvid", "upname", "sex", "content", "pictures", "rpid", "oid", "mid", "parent", "fans_grade", "ctime", "like", "level", "location"];

    /**
     * 分块构建 Blob：评论数上万时，先把所有行拼成一个超大字符串会造成 3-4 倍内存峰值，
     * 这里改成按 CSV_CHUNK_ROWS 分块，交给 Blob 自己管理（浏览器可落盘）。
     */
    function buildCSVBlob(comments) {
        // UTF-8 BOM 解决 Excel/WPS 打开中文乱码
        const parts = ['\uFEFF' + CSV_HEADERS.join(',') + '\r\n'];
        let chunk = [];

        for (const cmt of comments) {
            const row = [
                cmt.bvid,
                cmt.upname,
                cmt.sex,
                cmt.content,
                cmt.pictures,
                cmt.rpid,
                cmt.oid,
                cmt.mid,
                cmt.parent,
                cmt.fans_grade,
                cmt.ctime,
                cmt.like,
                cmt.level,
                cmt.location
            ];
            chunk.push(row.map(escapeCSVField).join(','));
            if (chunk.length >= CSV_CHUNK_ROWS) {
                parts.push(chunk.join('\r\n') + '\r\n');
                chunk = [];
            }
        }
        if (chunk.length > 0) {
            parts.push(chunk.join('\r\n') + '\r\n');
        }

        return new Blob(parts, { type: 'text/csv;charset=utf-8;' });
    }

    function downloadCSV(comments, filename) {
        if (comments.length === 0) {
            toast('没有可导出的评论数据', 'error');
            return;
        }

        const blob = buildCSVBlob(comments);
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", filename);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        // Delay revokeObjectURL to ensure browser has time to trigger the download
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function sanitizeFilename(name) {
        return name.replace(/[\\/:*?"<>|]/g, "_");
    }

    // ---------- src/utils/target.js ----------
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

    // ---------- src/core/exporter.js ----------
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

    // ---------- src/ui/dashboard.js ----------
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

    // ---------- src/ui/panel.js ----------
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

    // ---------- src/core/page-entry.js ----------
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

    // ---------- src/index.js ----------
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

})();

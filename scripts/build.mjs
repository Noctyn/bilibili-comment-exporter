/**
 * 零外部依赖构建脚本：将 src/ 模块与样式拼装为可读、未混淆的单文件用户脚本
 * bilibili_comment_exporter.user.js（兼容 Greasy Fork 审核与 Raw 直链自动更新）。
 *
 * 用法：
 *   node scripts/build.mjs          # 生成 bilibili_comment_exporter.user.js
 *   node scripts/build.mjs --check  # 仅校验现有产物是否与 src/ 一致
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const OUTPUT_PATH = path.join(ROOT, 'bilibili_comment_exporter.user.js');

const MODULE_ORDER = [
    'src/utils/crypto.js',
    'src/utils/api.js',
    'src/utils/csv.js',
    'src/utils/target.js',
    'src/core/exporter.js',
    'src/ui/dashboard.js',
    'src/ui/panel.js',
    'src/core/page-entry.js',
    'src/index.js',
];

function readText(relPath) {
    return fs.readFileSync(path.join(ROOT, relPath), 'utf8').replace(/\r\n/g, '\n');
}

function escapeTemplateLiteral(text) {
    return text.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
}

function indentBlock(text, spaces = 4) {
    const pad = ' '.repeat(spaces);
    return text
        .split('\n')
        .map(line => (line.length > 0 ? pad + line : ''))
        .join('\n');
}

function formatCssConstant(name, relPath) {
    const css = escapeTemplateLiteral(readText(relPath).trimEnd());
    return `    const ${name} = \`\n${indentBlock(css, 8)}\n    \`;`;
}

export function buildUserscript() {
    const meta = readText('src/meta.js').trimEnd();
    const parts = [
        meta,
        '',
        '(function () {',
        "    'use strict';",
        '',
        '    // ---------- 样式资源（由 src/styles/*.css 自动内联） ----------',
        formatCssConstant('CSS_STYLES', 'src/styles/panel.css'),
        '',
        formatCssConstant('BCE_SHADOW_CSS', 'src/styles/shadow-entry.css'),
    ];

    for (const relPath of MODULE_ORDER) {
        const body = readText(relPath).trim();
        parts.push('');
        parts.push(`    // ---------- ${relPath} ----------`);
        parts.push(indentBlock(body, 4));
    }

    parts.push('');
    parts.push('})();');
    parts.push('');

    return parts.join('\n');
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
    const checkOnly = process.argv.includes('--check');
    const built = buildUserscript();

    if (checkOnly) {
        const current = fs.existsSync(OUTPUT_PATH)
            ? fs.readFileSync(OUTPUT_PATH, 'utf8').replace(/\r\n/g, '\n')
            : '';
        if (current !== built) {
            console.error('bilibili_comment_exporter.user.js 与 src/ 源码不一致，请先运行 npm run build。');
            process.exit(1);
        }
        console.log('构建产物校验通过：bilibili_comment_exporter.user.js 与 src/ 完全一致。');
    } else {
        fs.writeFileSync(OUTPUT_PATH, built, 'utf8');
        const lineCount = built.split('\n').length - 1;
        console.log(`构建完成：bilibili_comment_exporter.user.js（${lineCount} 行）`);
    }
}

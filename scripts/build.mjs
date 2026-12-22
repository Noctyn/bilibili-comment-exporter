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

/**
 * 读取 package.json / src/meta.js / src/ui/panel.js 中的版本号。
 */
export function readVersions() {
    const pkg = JSON.parse(readText('package.json'));
    const metaMatch = readText('src/meta.js').match(/^\/\/\s*@version\s+(\S+)/m);
    const panelMatch = readText('src/ui/panel.js').match(/const\s+SCRIPT_VERSION\s*=\s*['"]([^'"]+)['"]/);
    return {
        packageJson: pkg.version || '',
        meta: metaMatch ? metaMatch[1] : '',
        panel: panelMatch ? panelMatch[1] : '',
    };
}

/**
 * 校验三处版本号完全一致；若传入 tag（如 v0.7.0），同时校验 tag 与版本号一致。
 */
export function assertVersionsConsistent(tag = '') {
    const versions = readVersions();
    const { packageJson, meta, panel } = versions;
    if (!packageJson || !meta || !panel || packageJson !== meta || packageJson !== panel) {
        throw new Error(
            `版本号不一致：package.json=${packageJson || '(空)'}, src/meta.js=${meta || '(空)'}, src/ui/panel.js=${panel || '(空)'}。请运行 npm run bump <version> 同步。`
        );
    }
    if (tag) {
        const normalizedTag = tag.replace(/^refs\/tags\//, '').replace(/^v/, '');
        if (normalizedTag !== packageJson) {
            throw new Error(`Tag (${tag}) 与脚本版本号 (${packageJson}) 不一致，请先运行 npm run bump ${normalizedTag}。`);
        }
    }
    return packageJson;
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
    const tagFlagIdx = process.argv.indexOf('--tag');
    const expectedTag = tagFlagIdx >= 0 ? (process.argv[tagFlagIdx + 1] || '') : '';
    const built = buildUserscript();

    if (checkOnly) {
        try {
            const ver = assertVersionsConsistent(expectedTag);
            const current = fs.existsSync(OUTPUT_PATH)
                ? fs.readFileSync(OUTPUT_PATH, 'utf8').replace(/\r\n/g, '\n')
                : '';
            if (current !== built) {
                console.error('bilibili_comment_exporter.user.js 与 src/ 源码不一致，请先运行 npm run build。');
                process.exit(1);
            }
            console.log(`构建产物校验通过（v${ver}）：bilibili_comment_exporter.user.js 与 src/ 完全一致。`);
        } catch (err) {
            console.error(err.message);
            process.exit(1);
        }
    } else {
        fs.writeFileSync(OUTPUT_PATH, built, 'utf8');
        const lineCount = built.split('\n').length - 1;
        console.log(`构建完成：bilibili_comment_exporter.user.js（${lineCount} 行）`);
    }
}

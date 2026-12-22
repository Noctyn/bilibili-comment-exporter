/**
 * 零外部依赖版本号同步脚本：
 *   npm run bump 0.7.0      # 同步 package.json / src/meta.js / src/ui/panel.js 并重新构建产物
 *   npm run bump v0.7.0     # 自动忽略前缀 v
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertVersionsConsistent, buildUserscript, OUTPUT_PATH } from './build.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;

const rawArg = (process.argv[2] || '').trim();
const nextVersion = rawArg.replace(/^v/i, '');

if (!SEMVER_RE.test(nextVersion)) {
    console.error('用法：npm run bump <version>（例如：npm run bump 0.7.0）');
    process.exit(1);
}

// 1) package.json
const pkgPath = path.join(ROOT, 'package.json');
const pkgText = fs.readFileSync(pkgPath, 'utf8').replace(/\r\n/g, '\n');
const pkgUpdated = pkgText.replace(
    /("version"\s*:\s*")[^"]+(")/,
    `$1${nextVersion}$2`
);
if (pkgUpdated === pkgText && !pkgText.includes(`"version": "${nextVersion}"`)) {
    console.error('未能更新 package.json 中的 version 字段');
    process.exit(1);
}
fs.writeFileSync(pkgPath, pkgUpdated, 'utf8');

// 2) src/meta.js
const metaPath = path.join(ROOT, 'src/meta.js');
const metaText = fs.readFileSync(metaPath, 'utf8').replace(/\r\n/g, '\n');
const metaUpdated = metaText.replace(
    /^(\/\/\s*@version\s+)\S+/m,
    `$1${nextVersion}`
);
if (metaUpdated === metaText && !/^\/\/\s*@version\s+/m.test(metaText)) {
    console.error('未能更新 src/meta.js 中的 @version 字段');
    process.exit(1);
}
fs.writeFileSync(metaPath, metaUpdated, 'utf8');

// 3) src/ui/panel.js
const panelPath = path.join(ROOT, 'src/ui/panel.js');
const panelText = fs.readFileSync(panelPath, 'utf8').replace(/\r\n/g, '\n');
const panelUpdated = panelText.replace(
    /(const\s+SCRIPT_VERSION\s*=\s*['"])[^'"]+(['"])/,
    `$1${nextVersion}$2`
);
if (panelUpdated === panelText && !panelText.includes(`SCRIPT_VERSION = '${nextVersion}'`)) {
    console.error('未能更新 src/ui/panel.js 中的 SCRIPT_VERSION 常量');
    process.exit(1);
}
fs.writeFileSync(panelPath, panelUpdated, 'utf8');

// 4) 重新构建单文件用户脚本并校验一致性
const built = buildUserscript();
fs.writeFileSync(OUTPUT_PATH, built, 'utf8');
assertVersionsConsistent(`v${nextVersion}`);

console.log(`已将版本号同步为 v${nextVersion} 并重新构建 bilibili_comment_exporter.user.js。`);
console.log('下一步发版命令：');
console.log(`  npm test`);
console.log(`  git add package.json src/meta.js src/ui/panel.js bilibili_comment_exporter.user.js`);
console.log(`  git commit -m "chore: release v${nextVersion}"`);
console.log(`  git tag v${nextVersion}`);
console.log(`  git push origin main --follow-tags`);

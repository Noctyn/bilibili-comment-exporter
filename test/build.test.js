import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { assertVersionsConsistent, buildUserscript, OUTPUT_PATH } from '../scripts/build.mjs';

test('package.json / src/meta.js / src/ui/panel.js 版本号保持一致', () => {
    const version = assertVersionsConsistent();
    assert.match(version, /^\d+\.\d+\.\d+/);
});

test('构建产物 bilibili_comment_exporter.user.js 与 src/ 源码保持同步', () => {
    const actual = fs.readFileSync(OUTPUT_PATH, 'utf8').replace(/\r\n/g, '\n');
    const expected = buildUserscript();
    assert.equal(actual, expected, 'bilibili_comment_exporter.user.js 与 src/ 不一致，请运行 npm run build');
});

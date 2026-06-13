// @ts-check
// 型検査の代替(依存ゼロ環境): src/とtests/の全jsをnode --checkで構文検査。
// 本物のプロジェクトでは tsc --noEmit / 型付き言語のコンパイラに置き換える(ADR-0001)。
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const files = [];
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.js')) files.push(p);
  }
}
for (const dir of ['src', 'tests', 'scripts']) if (fs.existsSync(dir)) walk(dir);

let bad = 0;
for (const f of files) {
  const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
  if (r.status !== 0) {
    bad += 1;
    const line = (r.stderr || '').split('\n').find((l) => l.includes('Error')) || '構文エラー';
    console.log(`[check] NG: ${f} ${line}`);
  }
}
if (bad > 0) process.exit(1);
console.log(`[check] OK: ${files.length} files`);

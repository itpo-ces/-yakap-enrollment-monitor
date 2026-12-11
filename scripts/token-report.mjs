// Rough token estimate (chars/4) for files Copilot is likely to read. Flags big ones.
// Usage: node scripts/token-report.mjs [limit=3000]
import { readdirSync, statSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
const limit = Number(process.argv[2] || 3000);
const skip = new Set(['node_modules', '.git', 'dist', 'vendor', 'local-data']);
const rows = [];
(function walk(d) {
  for (const f of readdirSync(d)) {
    if (skip.has(f)) continue;
    const p = join(d, f);
    if (statSync(p).isDirectory()) { walk(p); continue; }
    if (!/\.(md|js|mjs|css|html|json)$/.test(f)) continue;
    rows.push([Math.ceil(readFileSync(p, 'utf8').length / 4), p]);
  }
})('.');
rows.sort((a, b) => b[0] - a[0]);
for (const [t, p] of rows.slice(0, 25)) console.log(String(t).padStart(7), t > limit ? 'BIG' : '   ', p);
console.log('\nBIG = split it (modules ≤ ~250 lines) or avoid attaching it.');

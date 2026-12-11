// Splits docs/specs.md into small files under docs/spec/ so Copilot attaches only what it needs.
// Usage: node scripts/split-specs.mjs
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
const src = readFileSync('docs/specs.md', 'utf8').split('\n');
const out = 'docs/spec';
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const slug = t => t.toLowerCase().replace(/[`*]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const chunks = []; let cur = { name: 's00-header', title: 'Header', lines: [] };
let inFence = false;
for (const line of src) {
  if (line.startsWith('```')) inFence = !inFence;
  const h2 = !inFence && line.match(/^## (\d+)\.\s+(.*)/);
  const h3 = !inFence && line.match(/^### (\d+)\.(\d+)\s+(.*)/);
  const wantSplit3 = h3 && h3[1] === '6'; // split the big functional section per module
  if (h2 || wantSplit3) {
    chunks.push(cur);
    const n = h2 ? h2[1].padStart(2, '0') : `${h3[1].padStart(2, '0')}-${h3[2].padStart(2, '0')}`;
    const t = h2 ? h2[2] : h3[3];
    cur = { name: `s${n}-${slug(t)}`, title: (h2 ? '## ' : '### ') + t, lines: [] };
  }
  cur.lines.push(line);
}
chunks.push(cur);
const rows = ['# Spec index (generated — run `npm run spec:split` after editing docs/specs.md)', '',
  'Attach only the files you need. ~tokens = chars/4.', '', '| File | Title | ~tokens |', '|---|---|---|'];
for (const c of chunks) {
  const text = c.lines.join('\n').trim() + '\n';
  if (text.trim().length < 5) continue;
  writeFileSync(`${out}/${c.name}.md`, text);
  rows.push(`| ${c.name}.md | ${c.title.replace(/\|/g, '/')} | ${Math.ceil(text.length / 4)} |`);
}
writeFileSync(`${out}/INDEX.md`, rows.join('\n') + '\n');
console.log(`wrote ${rows.length - 6} files to ${out}/`);

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';

const root = resolve(import.meta.dirname, '..');
const modules = [
  'src/engine/normalizer.js',
  'src/import/parser.js',
  'src/engine/facility.js',
  'src/engine/matcher-index.js',
  'src/engine/matcher.js',
  'src/engine/validation.js',
  'src/engine/calculations.js',
  'src/engine/report-state.js',
  'src/engine/processor.js',
  'src/app/dataset-utils.js',
  'src/app/router.js',
  'src/app/theme.js',
  'src/storage/database.js',
  'src/storage/decisions.js',
  'src/storage/workspace.js',
  'src/modules/view-model.js',
  'src/modules/table-view.js',
  'src/modules/decision-ui.js',
  'src/modules/dependent-dialog-ui.js',
  'src/modules/manual-resolution.js',
  'src/modules/dependent-resolution.js',
  'src/modules/facility-resolution.js',
  'src/modules/resolution.js',
  'src/modules/summary.js',
  'src/modules/personnel.js',
  'src/modules/dependents.js',
  'src/modules/facilities.js',
  'src/modules/validation.js',
  'src/modules/datasets.js',
  'src/modules/import.js',
  'src/modules/export.js',
  'src/modules/export-ui.js',
  'src/modules/settings.js',
  'src/modules/manual.js',
  'src/app/pwa-updates.js',
  'src/app/select-search.js',
  'src/app/shell.js',
  'src/app/app.js'
];

async function source(path) {
  return readFile(resolve(root, path), 'utf8');
}

const [template, vendor, exceljs, tokens, styles, userManual, ...javascript] = await Promise.all([
  source('src/template.html'),
  source('vendor/xlsx.full.min.js'),
  source('node_modules/exceljs/dist/exceljs.min.js'),
  source('src/ui/tokens.css'),
  source('src/ui/app.css'),
  source('docs/user_manual.md'),
  ...modules.map(source)
]);

const inlineScript = javascript.map(code => code
  .replace(/^import[\s\S]*?from ['"][^'"]+['"];?\r?\n/gm, '')
  .replace(/\bexport\s+/g, '')).join('\n');

const bundle = template
  .replace('/*__CSS__*/', () => `${tokens}\n${styles}`)
  .replace('/*__VENDOR__*/', () => `\n${vendor.replace(/<\/script/gi, '<\\/script')}\n${exceljs.replace(/<\/script/gi, '<\\/script')}\n`)
  .replace('/*__JS__*/', () => `\n'use strict';\nglobalThis.__YEM_USER_MANUAL__ = ${JSON.stringify(userManual)};\n${inlineScript}\n`);
const buildId = createHash('sha256').update(bundle).digest('hex').slice(0, 12);
const serviceWorker = (await source('src/pwa/sw.js')).replace('__BUILD_ID__', buildId);
const output = resolve(root, 'dist');
await mkdir(output, { recursive: true });
await Promise.all([
  writeFile(resolve(output, 'index.html'), bundle),
  writeFile(resolve(output, 'manifest.webmanifest'), await source('src/pwa/manifest.webmanifest')),
  writeFile(resolve(output, 'sw.js'), serviceWorker)
]);
console.log(`Built dist/index.html (${Buffer.byteLength(bundle).toLocaleString()} bytes), manifest.webmanifest, and sw.js`);

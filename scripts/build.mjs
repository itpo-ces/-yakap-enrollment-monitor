import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const modules = [
  'src/engine/normalizer.js',
  'src/import/parser.js',
  'src/engine/facility.js',
  'src/engine/matcher.js',
  'src/engine/validation.js',
  'src/engine/calculations.js',
  'src/engine/processor.js',
  'src/app/dataset-utils.js',
  'src/app/router.js',
  'src/app/theme.js',
  'src/storage/database.js',
  'src/modules/datasets.js',
  'src/modules/import.js',
  'src/app/shell.js',
  'src/app/app.js'
];

async function source(path) {
  return readFile(resolve(root, path), 'utf8');
}

const [template, vendor, tokens, styles, ...javascript] = await Promise.all([
  source('src/template.html'),
  source('vendor/xlsx.full.min.js'),
  source('src/ui/tokens.css'),
  source('src/ui/app.css'),
  ...modules.map(source)
]);

const inlineScript = javascript.map(code => code
  .replace(/^import[\s\S]*?from ['"][^'"]+['"];?\r?\n/gm, '')
  .replace(/\bexport\s+/g, '')).join('\n');

const bundle = template
  .replace('/*__CSS__*/', () => `${tokens}\n${styles}`)
  .replace('/*__VENDOR__*/', () => `\n${vendor.replace(/<\/script/gi, '<\\/script')}\n`)
  .replace('/*__JS__*/', () => `\n'use strict';\n${inlineScript}\n`);
const output = resolve(root, 'dist');
await mkdir(output, { recursive: true });
await Promise.all([
  writeFile(resolve(output, 'index.html'), bundle),
  writeFile(resolve(output, 'manifest.webmanifest'), await source('src/pwa/manifest.webmanifest')),
  writeFile(resolve(output, 'sw.js'), await source('src/pwa/sw.js'))
]);
console.log(`Built dist/index.html (${Buffer.byteLength(bundle).toLocaleString()} bytes), manifest.webmanifest, and sw.js`);

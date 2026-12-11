import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'src');
const modules = new Map();
const visited = new Set();

async function collect(file) {
  const absolute = path.resolve(file);
  if (visited.has(absolute)) return;
  visited.add(absolute);
  let source = await readFile(absolute, 'utf8');
  const imports = [...source.matchAll(/^\s*import\s+\{([^}]+)\}\s+from\s+['"]([^'"]+)['"]\s*;?\s*$/gm)];
  for (const match of imports) {
    const dependency = path.resolve(path.dirname(absolute), `${match[2]}.js`);
    await collect(dependency);
  }
  const id = path.relative(root, absolute).split(path.sep).join('/');
  source = source.replace(
    /^\s*import\s+\{([^}]+)\}\s+from\s+['"]([^'"]+)['"]\s*;?\s*$/gm,
    (_match, bindings, specifier) => {
      const dependency = path.resolve(path.dirname(absolute), `${specifier}.js`);
      const dependencyId = path.relative(root, dependency).split(path.sep).join('/');
      return `const { ${bindings.trim()} } = __require(${JSON.stringify(dependencyId)});`;
    }
  );
  const exported = [];
  source = source.replace(
    /\bexport\s+(async\s+function|function|const|let|class)\s+([A-Za-z_$][\w$]*)/g,
    (_match, declaration, name) => {
      exported.push(name);
      return `${declaration} ${name}`;
    }
  );
  if (/^\s*(?:import|export)\s/m.test(source)) {
    throw new Error(`Unsupported module syntax in ${id}`);
  }
  source += `\nObject.assign(exports, { ${exported.join(', ')} });`;
  modules.set(id, source);
}

await collect(path.join(src, 'app', 'main.js'));
const runtime = [
  'const __modules = {',
  ...[...modules].map(([id, source]) =>
    `${JSON.stringify(id)}: function (exports, __require) {\n${source}\n},`
  ),
  '};',
  'const __cache = {};',
  'function __require(id) {',
  '  if (__cache[id]) return __cache[id];',
  '  const exports = (__cache[id] = {});',
  '  if (!__modules[id]) throw new Error(`Unknown bundled module: ${id}`);',
  '  __modules[id](exports, __require);',
  '  return exports;',
  '}',
  `__require(${JSON.stringify('src/app/main.js')});`
].join('\n');
new Function(runtime);

const [template, tokens, styles, bootstrap] = await Promise.all([
  readFile(path.join(src, 'index.html'), 'utf8'),
  readFile(path.join(src, 'ui', 'tokens.css'), 'utf8'),
  readFile(path.join(src, 'ui', 'app.css'), 'utf8'),
  readFile(path.join(src, 'app', 'theme-bootstrap.js'), 'utf8')
]);
const output = template
  .replace('/*__STYLES__*/', `${tokens}\n${styles}`)
  .replace('/*__THEME_BOOTSTRAP__*/', bootstrap.trim())
  .replace('/*__APP_BUNDLE__*/', runtime);
if (/\/\*__(?:STYLES|THEME_BOOTSTRAP|APP_BUNDLE)__\*\//.test(output)) {
  throw new Error('Unresolved build placeholder in HTML template');
}
if (/https?:\/\//i.test(output)) {
  throw new Error('The bundled app must not contain absolute network URLs');
}

const dist = path.join(root, 'dist');
await mkdir(dist, { recursive: true });
await writeFile(path.join(dist, 'index.html'), output);
await writeFile(path.join(dist, 'manifest.webmanifest'), JSON.stringify({
  name: 'YAKAP Enrollment Monitor',
  short_name: 'YAKAP Monitor',
  start_url: './',
  scope: './',
  display: 'standalone',
  background_color: '#F4FAF9',
  theme_color: '#0F8B7F',
  icons: [{
    src: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 64 64%22%3E%3Crect width=%2264%22 height=%2264%22 rx=%2214%22 fill=%22%230F8B7F%22/%3E%3Cpath d=%22M16 33h32M32 17v32%22 stroke=%22white%22 stroke-width=%226%22/%3E%3C/svg%3E',
    sizes: 'any',
    type: 'image/svg+xml',
    purpose: 'any maskable'
  }]
}, null, 2) + '\n');
await writeFile(path.join(dist, 'sw.js'), `const CACHE = 'yem-shell-v1';
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(['./', './index.html', './manifest.webmanifest'])));
  self.skipWaiting();
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))));
  self.clients.claim();
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request)));
});
`);
console.log(`Built dist/index.html (${Buffer.byteLength(output)} bytes)`);

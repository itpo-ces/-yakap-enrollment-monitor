import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { renderManualMarkdown } from '../src/modules/manual.js';

const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');

function luminance(hex) {
  const channels = hex.match(/[a-f\d]{2}/gi).map(value => Number.parseInt(value, 16) / 255)
    .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(left, right) {
  const values = [luminance(left), luminance(right)];
  return (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05);
}

test('light and dark design tokens meet AA for normal text', async () => {
  const css = await read('src/ui/tokens.css');
  const light = css.split(':root[data-theme="dark"]')[0];
  const dark = css.split(':root[data-theme="dark"]')[1];
  const token = (block, name) => block.match(new RegExp(`${name}:\\s*(#[a-f\\d]{6})`, 'i'))[1];
  assert.ok(contrast(token(light, '--text'), token(light, '--surface')) >= 4.5);
  assert.ok(contrast(token(light, '--text-muted'), token(light, '--surface')) >= 4.5);
  assert.ok(contrast(token(light, '--on-primary'), token(light, '--primary')) >= 4.5);
  assert.ok(contrast(token(light, '--success'), token(light, '--surface')) >= 4.5);
  assert.ok(contrast(token(light, '--warning'), token(light, '--surface')) >= 4.5);
  assert.ok(contrast(token(light, '--danger'), token(light, '--surface')) >= 4.5);
  assert.ok(contrast(token(dark, '--text'), token(dark, '--surface')) >= 4.5);
  assert.ok(contrast(token(dark, '--text-muted'), token(dark, '--surface')) >= 4.5);
});

test('release shell blocks outbound connections and service worker is versioned at build time', async () => {
  const [template, serviceWorker, build] = await Promise.all([
    read('src/template.html'), read('src/pwa/sw.js'), read('scripts/build.mjs')
  ]);
  assert.match(template, /connect-src 'none'/);
  assert.doesNotMatch(template, /https?:\/\/|<script[^>]+src=/i);
  assert.match(serviceWorker, /__BUILD_ID__/);
  assert.match(serviceWorker, /event\.waitUntil\(self\.skipWaiting\(\)/);
  assert.match(serviceWorker, /client\.navigate\(client\.url\)/);
  assert.match(build, /createHash\('sha256'\)/);
});

test('user manual is included from the Markdown source at build time', async () => {
  const [manual, build, router] = await Promise.all([
    read('docs/user_manual.md'), read('scripts/build.mjs'), read('src/app/router.js')
  ]);
  assert.match(manual, /^# YAKAP Enrollment Monitor User Manual/m);
  assert.match(build, /docs\/user_manual\.md/);
  assert.match(build, /__YEM_USER_MANUAL__/);
  assert.match(router, /\['manual', 'User Manual'\]/);
});

test('manual renderer creates nested anchors and escapes unsafe HTML', () => {
  const rendered = renderManualMarkdown([
    '# Manual',
    '',
    '## First section',
    '',
    'Text with **bold**, `code`, and <script>alert(1)</script>.',
    '',
    '### Nested section',
    '',
    '| Item | Value |',
    '|---|---|',
    '| One | Two |'
  ].join('\n'));
  assert.deepEqual(rendered.headings.map(item => [item.level, item.id]), [
    [1, 'manual-manual'], [2, 'manual-first-section'], [3, 'manual-nested-section']
  ]);
  assert.match(rendered.html, /id="manual-first-section"/);
  assert.match(rendered.html, /<strong>bold<\/strong>/);
  assert.match(rendered.html, /<code>code<\/code>/);
  assert.match(rendered.html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(rendered.html, /<script>/);
  assert.match(rendered.html, /<table>/);
});

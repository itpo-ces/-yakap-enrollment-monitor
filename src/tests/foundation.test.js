import test from 'node:test';
import assert from 'node:assert/strict';
import { formatDatasetLabel, localDateString } from '../app/dataset.js';
import { resolveRoute } from '../app/router.js';
import { resolveTheme } from '../app/theme.js';

test('theme resolution follows system only in auto mode', () => {
  assert.equal(resolveTheme('auto', true), 'dark');
  assert.equal(resolveTheme('auto', false), 'light');
  assert.equal(resolveTheme('light', true), 'light');
  assert.equal(resolveTheme('dark', false), 'dark');
});

test('hash router resolves known routes and falls back to import', () => {
  assert.equal(resolveRoute('#/datasets').path, '/datasets');
  assert.equal(resolveRoute('#/unknown').path, '/import');
  assert.equal(resolveRoute('').path, '/import');
});

test('dataset labels derive their month from the stored ISO date', () => {
  assert.match(formatDatasetLabel({ unit: 'PRO 11', periodDate: '2026-12-11' }), /PRO 11 · Dec 2026/);
  assert.equal(localDateString(new Date(2026, 11, 11)), '2026-12-11');
});

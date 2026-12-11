import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRoute } from '../src/app/router.js';
import { formatPeriod, normalizeDataset } from '../src/app/dataset-utils.js';

test('parseRoute accepts known hash routes and defaults invalid routes', () => {
  assert.equal(parseRoute('#/matched'), 'matched');
  assert.equal(parseRoute('#/not-in-alpha'), 'not-in-alpha');
  assert.equal(parseRoute('#/unknown'), 'import');
  assert.equal(parseRoute(''), 'import');
});

test('formatPeriod derives a stable month label and full display date', () => {
  assert.equal(formatPeriod('2026-12-11').short, 'Dec 2026');
  assert.equal(formatPeriod('2026-12-11').full, '11 Dec 2026');
});

test('normalizeDataset trims text and preserves identifiers and dates as strings', () => {
  const result = normalizeDataset({
    unit: '  PRO 11  ',
    periodDate: '2026-12-11',
    prescribedStrength: '4250'
  }, 'dataset-1', '2026-12-11T10:00:00.000Z');

  assert.equal(result.datasetId, 'dataset-1');
  assert.equal(result.unit, 'PRO 11');
  assert.equal(result.name, 'PRO 11 · Dec 2026');
  assert.equal(result.prescribedStrength, '4250');
  assert.equal(result.periodDate, '2026-12-11');
  assert.equal(result.archived, false);
  assert.deepEqual(result.kpi, {});
});

test('normalizeDataset rejects missing unit or invalid period dates', () => {
  assert.throws(() => normalizeDataset({ unit: '', periodDate: '2026-12-11' }));
  assert.throws(() => normalizeDataset({ unit: 'PRO 11', periodDate: '2026-02-31' }));
});

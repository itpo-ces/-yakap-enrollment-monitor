import test from 'node:test';
import assert from 'node:assert/strict';
import { alternateEnrollment, createReadOnlyViewModel, filterRows, issueSummary } from '../src/modules/view-model.js';
import { facilitiesPage } from '../src/modules/facilities.js';
import { datasetPage } from '../src/modules/datasets.js';
import { matchedPage, notInAlphaPage, notInYakapPage } from '../src/modules/personnel.js';
import { summaryPage } from '../src/modules/summary.js';
import { validationPage } from '../src/modules/validation.js';

const alpha = [{ id: 'a:2', rank: 'PO1', lastName: 'A', firstName: 'ONE', badge: '001' }];
const yakap = [
  { id: 'y:2', lastName: 'A', firstName: 'ONE', memberStd: 'Yes', facility: 'PNP Hospital' },
  { id: 'y:3', lastName: 'B', firstName: 'TWO', memberStd: 'Yes', facility: '' }
];

test('builds mutually exclusive read-only personnel lists', () => {
  const model = createReadOnlyViewModel({
    alpha,
    yakap,
    matches: [{ yakapId: 'y:2', alphaId: 'a:2', isPrimary: true, tier: 'T1' }],
    candidates: [{ yakapId: 'y:3', alphaId: 'a:3', score: 92, reason: 'similar' }],
    issues: [],
    snapshots: [{ version: 1, figures: { facilities: [], E: 1 } }]
  });
  assert.equal(model.confirmed.length, 1);
  assert.equal(model.notInAlpha.length, 1);
  assert.equal(model.notInAlpha[0].possibleMatches.length, 1);
  assert.equal(model.notInYakap.length, 0);
});

test('derives issue counts and alternate enrollment without changing totals', () => {
  const summary = issueSummary([
    { severity: 'High', status: 'Open' },
    { severity: 'High', status: 'Resolved' },
    { severity: 'Info', status: 'Open' }
  ]);
  assert.equal(summary.total, 3);
  assert.equal(summary.High, 2);
  assert.equal(summary.byStatus.Open, 2);
  assert.equal(alternateEnrollment({ B: 4, E: 2, classCEnrolled: 1 }), 75);
  assert.equal(alternateEnrollment({ B: 0, E: 2, classCEnrolled: 1 }), null);
});

test('filters rows by search and exact column values', () => {
  const rows = [{ rank: 'PO1', subUnit: 'A', name: 'ONE' }, { rank: 'PO2', subUnit: 'B', name: 'TWO' }];
  assert.deepEqual(filterRows(rows, 'two', { rank: 'PO2' }), [rows[1]]);
  assert.deepEqual(filterRows(rows, '', { rank: 'PO1' }), [rows[0]]);
});

test('renders every P2 module from a synthetic reconciled snapshot', () => {
  const alpha = [
    { id: 'a:2', lastName: 'A', firstName: 'ONE', badge: '001', srcRow: 2 },
    { id: 'a:3', lastName: 'C', firstName: 'THREE', badge: '003', srcRow: 3 }
  ];
  const yakap = [
    { id: 'y:2', lastName: 'A', firstName: 'ONE', memberStd: 'Yes', fpeStd: 'No', facility: 'PNP Hospital', srcRow: 2 },
    { id: 'y:3', lastName: 'B', firstName: 'TWO', memberStd: 'VERIFY', fpeStd: 'No', facility: '', srcRow: 3 }
  ];
  const report = {
    B: 2, C: 1, D: 0, E: 1, F: 50, G: 1, H: 50, classCEnrolled: 0, confirmedCount: 1,
    duplicateCount: 0, notInAlphaCount: 1, notInYakapCount: 1, matchedMemberNo: 0, fpeYes: 0,
    facilities: [{ name: 'PNP Hospital', class: 'A', basis: 'keyword', count: 1 }]
  };
  const model = createReadOnlyViewModel({
    alpha, yakap,
    matches: [{ yakapId: 'y:2', alphaId: 'a:2', isPrimary: true, tier: 'T1', basis: 'auto' }],
    candidates: [], issues: [],
    snapshots: [{
      version: 1, refreshedAt: '2026-01-01T00:00:00.000Z', figures: report,
      reconciliation: { passed: true, checks: ['yakap', 'alpha', 'facilities', 'strength', 'pending']
        .map(id => ({ id, passed: true })) }
    }]
  });
  const dataset = { unit: 'Synthetic Unit', periodDate: '2026-01-01' };
  const pages = [
    summaryPage(dataset, model), matchedPage(dataset, model), notInAlphaPage(dataset, model),
    notInYakapPage(dataset, model), facilitiesPage(dataset, model), validationPage(dataset, model)
  ];
  assert.ok(pages.every(page => page.includes('<h1>')));
  assert.match(pages[0], /✓ Valid/);
  assert.match(pages[4], /✓ Reconciled/);
  assert.match(pages[4], /class="class-badge class-a">Class A/);
  assert.match(pages[4], /facility-class-legend/);
  assert.match(pages[4], /Class A/);
  assert.match(pages[5], /✓ Reconciled/);
});

test('labels dataset metrics in plain language', () => {
  const page = datasetPage([{
    datasetId: 'synthetic', unit: 'PRO 11', periodDate: '2026-12-12', createdAt: '2026-12-12',
    updatedAt: '2026-12-12', kpi: { C: 2695, D: 5599, E: 8294, F: 81.27, G: 1912, H: 18.73 }
  }]);
  assert.match(page, /PRO \/ Other/);
  assert.match(page, /Total enrolled/);
  assert.match(page, /Enrollment rate/);
  assert.match(page, /Variance rate/);
  assert.doesNotMatch(page, /<dt>[C-H]<\/dt>/);
});

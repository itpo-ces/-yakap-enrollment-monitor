import test from 'node:test';
import assert from 'node:assert/strict';
import { createReportState, reviewerValid } from '../src/engine/report-state.js';
import { createReadOnlyViewModel } from '../src/modules/view-model.js';

const alpha = [
  { id: 'a:2', rank: 'PO1', lastName: 'ONE', firstName: 'ALPHA', badge: '001', nLast: 'ONE', nFirst: 'ALPHA', nMiddle: '', nQual: '', key: 'ONE ALPHA', facilityNorm: '' },
  { id: 'a:3', rank: 'NUP', lastName: 'TWO', firstName: 'BRAVO', badge: '', nLast: 'TWO', nFirst: 'BRAVO', nMiddle: '', nQual: '', key: 'TWO BRAVO', facilityNorm: '' }
];
const yakap = [
  { id: 'y:2', lastName: 'ONE', firstName: 'ALPHA', memberStd: 'Yes', fpeStd: 'Yes', facility: 'Civilian Hospital', facilityNorm: 'CIVILIAN HOSPITAL' },
  { id: 'y:3', lastName: 'TWO', firstName: 'BRAVO', memberStd: 'Yes', fpeStd: 'No', facility: 'PNP Hospital', facilityNorm: 'PNP HOSPITAL' }
];

test('manual match and dependent decisions produce mutually exclusive reconciled state', () => {
  const manual = { yakapId: 'y:2', alphaId: 'a:2', isPrimary: true, basis: 'manual', reviewer: 'Reviewer' };
  const state = createReportState({
    alpha, yakap, matches: [manual], candidates: [], dependents: []
  }, '2');
  assert.equal(state.report.confirmedCount, 1);
  assert.equal(state.report.notInAlphaCount, 1);
  assert.equal(state.reconciliation.passed, true);

  const withDependent = createReportState({
    alpha, yakap, matches: [manual], candidates: [],
    dependents: [{ yakapId: 'y:3', principalAlphaId: 'a:2', relationship: 'child' }]
  }, '2');
  assert.equal(withDependent.report.dependentCount, 1);
  assert.equal(withDependent.report.E, 1);
  assert.equal(withDependent.report.notInAlphaCount, 0);
  assert.equal(withDependent.reconciliation.checks.find(check => check.id === 'yakap').passed, true);
});

test('rejected candidates stop being suggested or counted as uncertain', () => {
  const state = createReportState({
    alpha, yakap, matches: [], candidates: [
      { yakapId: 'y:2', alphaId: 'a:2', status: 'open', score: 91, reason: 'similar' },
      { yakapId: 'y:3', alphaId: 'a:3', status: 'rejected', score: 90, reason: 'similar' }
    ], dependents: []
  }, '2');
  assert.equal(state.matches.uncertain.length, 1);
  assert.equal(state.matches.unmatched.length, 1);
  const model = createReadOnlyViewModel({
    alpha, yakap, matches: [], candidates: [
      { yakapId: 'y:2', alphaId: 'a:2', status: 'open', score: 91, reason: 'similar' },
      { yakapId: 'y:3', alphaId: 'a:3', status: 'rejected', score: 90, reason: 'similar' }
    ], issues: [], snapshots: [], dependents: []
  });
  assert.deepEqual(model.notInAlpha.map(item => item.possibleMatches.length), [1, 0]);
});

test('facility overrides recompute C and D without changing enrollment', () => {
  const state = createReportState({
    alpha, yakap,
    matches: [
      { yakapId: 'y:2', alphaId: 'a:2', isPrimary: true },
      { yakapId: 'y:3', alphaId: 'a:3', isPrimary: true }
    ],
    candidates: [], dependents: [],
    facilityOverrides: [{ facilityNorm: 'CIVILIAN HOSPITAL', class: 'A', reason: 'Verified PNP-operated' }]
  }, '2');
  assert.equal(state.report.C, 2);
  assert.equal(state.report.D, 0);
  assert.equal(state.report.E, 2);
  assert.equal(state.report.facilities.find(item => item.normalized === 'CIVILIAN HOSPITAL').overridden, true);
});

test('reviewer validation requires a 2–60 character free-text name', () => {
  assert.equal(reviewerValid(''), false);
  assert.equal(reviewerValid('A'), false);
  assert.equal(reviewerValid('AB'), true);
  assert.equal(reviewerValid('x'.repeat(60)), true);
  assert.equal(reviewerValid('x'.repeat(61)), false);
});


import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeAlphaRecord, normalizeName, normalizeYesNo, normalizeYakapRecord } from '../src/engine/normalizer.js';
import { classifyFacility } from '../src/engine/facility.js';
import { matchRecords } from '../src/engine/matcher.js';
import { calculateReport, reconcile } from '../src/engine/calculations.js';
import { validateRecords } from '../src/engine/validation.js';

test('normalizes names, diacritics, punctuation and trailing qualifiers', () => {
  const record = normalizeAlphaRecord({
    lastName: 'Dela-Cruz  Jr.', firstName: 'JosÉ', middleName: 'Ñ. Santos', badge: '000123'
  }, 3);
  assert.equal(record.nLast, 'DELA CRUZ');
  assert.equal(record.nFirst, 'JOSE');
  assert.equal(record.nMiddle, 'N SANTOS');
  assert.equal(record.nQual, 'JR');
  assert.equal(record.badge, '000123');
  assert.equal(record.srcRow, 3);
});

test('standardizes only explicit yes and no values', () => {
  assert.equal(normalizeYesNo('TRUE'), 'Yes');
  assert.equal(normalizeYesNo('0'), 'No');
  assert.equal(normalizeYesNo(''), 'VERIFY');
  assert.equal(normalizeYesNo('unknown'), 'VERIFY');
});

test('facility classifier prioritizes A and weak mid-name Camp as C', () => {
  assert.equal(classifyFacility('Camp Quintin M. Merecido Hospital').class, 'A');
  assert.equal(classifyFacility('Regional Medical and Dental Unit 11').class, 'A');
  assert.equal(classifyFacility('City Camp District Health Center').class, 'C');
  assert.equal(classifyFacility('Davao Regional Medical Center').class, 'B');
  assert.equal(classifyFacility('A').class, 'C');
  assert.equal(classifyFacility('').class, 'C');
});

test('matches exact records, qualifier-only Alpha names and uncertain conflicts', () => {
  const alpha = [
    normalizeAlphaRecord({ lastName: 'RIZAL', firstName: 'JOSE', middleName: 'P', badge: '1' }, 2),
    normalizeAlphaRecord({ lastName: 'MABINI JR', firstName: 'APOLINARIO', middleName: 'M', badge: '2' }, 3),
    normalizeAlphaRecord({ lastName: 'LUNA', firstName: 'JUAN', middleName: 'N', badge: '3' }, 4),
    normalizeAlphaRecord({ lastName: 'LUNA', firstName: 'JUAN', middleName: 'N JR', badge: '4' }, 5)
  ];
  const yakap = [
    normalizeYakapRecord({ lastName: 'RIZAL', firstName: 'JOSE', middleName: 'P', member: 'Yes', facility: 'PNP Hospital' }, 2),
    normalizeYakapRecord({ lastName: 'MABINI', firstName: 'APOLINARIO', middleName: 'M', member: 'Y' }, 3),
    normalizeYakapRecord({ lastName: 'LUNA', firstName: 'JUAN', middleName: 'N', member: 'Yes' }, 5)
  ];
  const result = matchRecords(alpha, yakap);
  assert.equal(result.confirmed[0].tier, 'T1');
  assert.equal(result.confirmed[1].tier, 'T4');
  assert.equal(result.uncertain[0].tier, 'T3');
  assert.equal(result.uncertain[0].candidateIds.length, 2);
});

test('selects one duplicate primary and flags conflicting enrollment', () => {
  const alpha = [normalizeAlphaRecord({ lastName: 'R', firstName: 'A', middleName: 'M', badge: '1' }, 2)];
  const yakap = [
    normalizeYakapRecord({ lastName: 'R', firstName: 'A', middleName: 'M', member: 'No', facility: '' }, 2),
    normalizeYakapRecord({ lastName: 'R', firstName: 'A', middleName: 'M', member: 'Yes', facility: 'PNP Hospital' }, 3)
  ];
  const result = matchRecords(alpha, yakap);
  assert.equal(result.confirmed.length, 1);
  assert.equal(result.duplicates.length, 1);
  assert.equal(result.duplicates[0].yakapId, 'y:2');
  assert.ok(result.conflicts.length);
});

test('indexed matcher preserves compact, fuzzy and similar-name tiers', () => {
  const alpha = [
    normalizeAlphaRecord({ lastName: 'DE LA CRUZ', firstName: 'MARIA', middleName: 'SANTOS', badge: '1' }, 2),
    normalizeAlphaRecord({ lastName: 'REYES', firstName: 'JONATHAN', middleName: 'M', badge: '2' }, 3),
    normalizeAlphaRecord({ lastName: 'FLORES', firstName: 'ANA', middleName: 'LUNA', badge: '3' }, 4),
    normalizeAlphaRecord({ lastName: 'GARCIA', firstName: 'SOFIA', middleName: 'ISABEL', badge: '4' }, 5)
  ];
  const yakap = [
    normalizeYakapRecord({ lastName: 'DELACRUZ', firstName: 'MARIA', middleName: 'SANTOS' }, 2),
    normalizeYakapRecord({ lastName: 'REYES', firstName: 'JONATAN', middleName: 'M' }, 3),
    normalizeYakapRecord({ lastName: 'LUNA', firstName: 'ANA', middleName: 'FLORES' }, 4),
    normalizeYakapRecord({ lastName: 'GARXIA', firstName: 'SOFFA', middleName: 'ISABELL' }, 5)
  ];
  const progress = [];
  const result = matchRecords(alpha, yakap, { onProgress: value => progress.push(value) });
  assert.deepEqual(result.uncertain.map(item => item.tier), ['T7', 'T8', 'T9']);
  assert.equal(result.confirmed[0].tier, 'T2');
  assert.deepEqual(progress, [28, 80]);
});

test('calculations exclude uncertain registrations and Class C from C/D', () => {
  const alpha = [
    normalizeAlphaRecord({ lastName: 'A', firstName: 'ONE', middleName: 'M', badge: '1' }, 2),
    normalizeAlphaRecord({ lastName: 'B', firstName: 'TWO', middleName: 'M', badge: '2' }, 3),
    normalizeAlphaRecord({ lastName: 'C', firstName: 'THREE', middleName: 'M', badge: '3' }, 4)
  ];
  const yakap = alpha.map((record, index) => normalizeYakapRecord({
    lastName: record.lastName, firstName: record.firstName, middleName: record.middleName,
    member: 'Yes', facility: ['PNP Hospital', 'Civilian Hospital', ''][index], memberPin: `${index + 1}`
  }, index + 2));
  const matched = matchRecords(alpha, yakap);
  const report = calculateReport(alpha, yakap, matched, '4');
  assert.equal(report.B, 4);
  assert.equal(report.C, 1);
  assert.equal(report.D, 1);
  assert.equal(report.E, 2);
  assert.equal(report.F, 50);
  assert.equal(report.G, 2);
  assert.equal(report.H, 50);
  assert.equal(report.classCEnrolled, 1);
  assert.ok(reconcile(alpha, yakap, matched, report, 0).checks.every(check => check.passed));
});

test('validation reports duplicate badges, ambiguous values and 11-digit PINs', () => {
  const alpha = [
    normalizeAlphaRecord({ rank: 'PO1', badge: '0001', lastName: 'A', firstName: 'A', middleName: 'A' }, 2),
    normalizeAlphaRecord({ rank: 'PO1', badge: '0001', lastName: 'B', firstName: 'B', middleName: 'B' }, 3),
    normalizeAlphaRecord({ rank: 'PO1', badge: '', lastName: 'C', firstName: 'C', middleName: 'C' }, 4)
  ];
  const yakap = [normalizeYakapRecord({
    lastName: 'X', firstName: 'Y', middleName: 'Z', memberPin: '12345678901', member: '', withFpe: '', facility: ''
  }, 2)];
  const issues = validateRecords(alpha, yakap, matchRecords(alpha, yakap), ['NUP']);
  assert.ok(issues.some(issue => issue.type === 'duplicate-badge' && issue.severity === 'High'));
  assert.ok(issues.some(issue => issue.type === 'missing-badge' && issue.severity === 'Medium'));
  assert.ok(issues.some(issue => issue.type === 'ambiguous-yes-no'));
  assert.ok(issues.some(issue => issue.type === 'pin-11-digit'));
});

test('normalizer preserves identifiers as strings and removes spaces consistently', () => {
  assert.equal(normalizeName('  D E   L A  CRUZ  '), 'D E L A CRUZ');
  assert.equal(normalizeName('ǪUINTIN'), 'QUINTIN');
});

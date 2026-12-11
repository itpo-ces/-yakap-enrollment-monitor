import test from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import { buildWorkbook, csvForRoute, exportAvailable } from '../src/modules/export.js';
import { parseRules } from '../src/modules/settings.js';

globalThis.ExcelJS = ExcelJS;

const dataset = { unit: 'Synthetic Unit', periodDate: '2026-12-11' };
const model = {
  snapshot: {
    refreshedAt: '2026-12-11T10:00:00.000Z',
    reconciliation: { passed: true },
    figures: { B: 2, C: 1, D: 0, E: 1, F: 50, G: 1, H: 50 }
  },
  pendingChanges: [],
  confirmed: [{
    alphaId: 'a-1', yakapId: 'y-1', basis: 'manual', tier: 'Manual', reviewer: 'Synthetic Reviewer',
    note: 'Verified', alpha: { rank: 'PO1', lastName: 'Alpha', firstName: 'One', badge: '0001',
      pstatus: 'Active', subUnit: 'Unit', srcRow: 2 },
    yakap: { memberPin: '001234567890', memberStd: 'Yes', facility: 'Synthetic PNP Hospital',
      facilityNorm: 'SYNTHETIC PNP HOSPITAL', fpeStd: 'Yes', srcRow: 3 }
  }],
  notInAlpha: [{
    lastName: 'Possible', firstName: 'Person', memberPin: '001234567891', memberStd: 'Yes',
    facility: 'Hospital', fpeStd: 'No', possibleMatches: [{ score: 90, reason: 'Synthetic similarity' }],
    rejectedMatches: [], possibleBadge: '0002', srcRow: 4
  }],
  notInYakap: [],
  dependents: [],
  facilities: [{ name: 'Synthetic PNP Hospital', normalized: 'SYNTHETIC PNP HOSPITAL',
    class: 'A', count: 1, basis: 'PNP facility keyword', overridden: false }],
  issues: []
};

test('CSV export is BOM-prefixed and safely quotes values', () => {
  const csv = csvForRoute('not-in-alpha', model);
  assert.equal(csv.charCodeAt(0), 0xfeff);
  assert.match(csv, /001234567891/);
  assert.match(csv, /90% · Synthetic similarity/);
});

test('export is blocked for invalid or pending snapshots', () => {
  assert.equal(exportAvailable(model), true);
  assert.equal(exportAvailable({ ...model, pendingChanges: [{}] }), false);
  assert.throws(() => buildWorkbook(dataset, { ...model, pendingChanges: [{}] }), /pending/);
});

test('workbook has seven sheets, live formulas, text identifiers and highlights', async () => {
  const workbook = buildWorkbook(dataset, model);
  assert.deepEqual(workbook.worksheets.map(sheet => sheet.name), [
    'Enrollment Summary Report', 'Matched PNP Personnel', 'Not Found in PNP Alpha List',
    'Not Found in YAKAP Registration', 'Facility Breakdown', 'Data Validation', 'Dependents'
  ]);
  assert.equal(workbook.getWorksheet('Enrollment Summary Report').getCell('C8').value.formula.startsWith('COUNTIFS'), true);
  assert.equal(workbook.getWorksheet('Matched PNP Personnel').getColumn(7).numFmt, '@');
  assert.equal(workbook.getWorksheet('Not Found in PNP Alpha List').getRow(2).fill.fgColor.argb, 'FFFFF2A8');

  const roundTrip = new ExcelJS.Workbook();
  await roundTrip.xlsx.load(await workbook.xlsx.writeBuffer());
  assert.equal(roundTrip.worksheets.length, 7);
  assert.equal(roundTrip.getWorksheet('Enrollment Summary Report').getCell('C8').value.formula.startsWith('COUNTIFS'), true);
});

test('facility rule parser validates and normalizes editable rules', () => {
  assert.deepEqual(parseRules('startsWith|REGIONAL HOSPITAL|A|on\ncontains|CLINIC|B|off'), [
    { id: 'rule-1', type: 'startsWith', pattern: 'REGIONAL HOSPITAL', class: 'A', enabled: true },
    { id: 'rule-2', type: 'contains', pattern: 'CLINIC', class: 'B', enabled: false }
  ]);
  assert.throws(() => parseRules('unknown|facility|A|on'), /Facility rule 1/);
});

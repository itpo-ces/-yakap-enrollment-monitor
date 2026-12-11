import test from 'node:test';
import assert from 'node:assert/strict';
import { canonicalHeader, detectColumnMap, rowsFromMatrix } from '../src/import/parser.js';

test('column matching ignores case, spaces and underscores', () => {
  assert.equal(canonicalHeader('Member PIN'), 'memberpin');
  assert.equal(canonicalHeader('MEMBER_PIN'), 'memberpin');
  assert.equal(canonicalHeader(' YAKAP Facility Name '), 'yakapfacilityname');
});

test('detectColumnMap maps expected columns and reports missing required fields', () => {
  const detected = detectColumnMap(
    ['Rank', 'Last Name', '', 'First Name', 'Middle Name', 'Badge_Number'],
    'alpha'
  );
  assert.equal(detected.map.lastName, 1);
  assert.equal(detected.map.firstName, 3);
  assert.deepEqual(detected.missing, []);
  const yakap = detectColumnMap(['LASTNAME', 'FIRSTNAME', 'MIDDLENAME', 'MEMBER_PIN'], 'yakap');
  assert.ok(yakap.missing.includes('member'));
});

test('rowsFromMatrix keeps identifiers and all cell values as strings', () => {
  const rows = rowsFromMatrix([
    ['Badge Number', 'Rank'],
    ['000123', 'PO1'],
    ['', 'NUP']
  ], { badge: 0, rank: 1 });
  assert.equal(rows[0].badge, '000123');
  assert.equal(rows[0].rank, 'PO1');
  assert.equal(rows[0].srcRow, 2);
  assert.equal(rows[1].badge, '');
});

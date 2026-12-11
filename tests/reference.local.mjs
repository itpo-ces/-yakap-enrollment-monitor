import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { detectColumnMap, parseWorkbook, rowsFromMatrix } from '../src/import/parser.js';
import { normalizeAlphaRecord, normalizeYakapRecord } from '../src/engine/normalizer.js';
import { processEngine } from '../src/engine/processor.js';

const root = resolve(import.meta.dirname, '..');
const alphaPath = resolve(root, 'local-data', 'PNP_PRO_11_Personnel_Alpha_List.xlsx');
const yakapPath = resolve(root, 'local-data', 'PRO11_YAKAP_PhilHealth_Enrollment_Report.xlsx');
if (!await exists(alphaPath) || !await exists(yakapPath)) {
  console.log('test:ref skipped (reference files not present)');
  process.exit(0);
}

const require = createRequire(import.meta.url);
globalThis.XLSX = require('../vendor/xlsx.full.min.js');
const alphaFile = await localFile(alphaPath);
const yakapFile = await localFile(yakapPath);
const [alphaParsed, yakapParsed] = await Promise.all([parseWorkbook(alphaFile), parseWorkbook(yakapFile)]);
const alphaMap = detectColumnMap(alphaParsed.headers, 'alpha');
const yakapMap = detectColumnMap(yakapParsed.headers, 'yakap');
assert.deepEqual(alphaMap.missing, []);
assert.deepEqual(yakapMap.missing, []);
const alpha = rowsFromMatrix(alphaParsed.matrix, alphaMap.map).map(normalizeAlphaRecord);
const yakap = rowsFromMatrix(yakapParsed.matrix, yakapMap.map).map(normalizeYakapRecord);
const result = processEngine({ alpha, yakap, prescribedStrength: '10206',
  thresholds: { firstNameThreshold: 85, wholeNameThreshold: 85 } });
const actual = {
  alphaRows: alpha.length, yakapRows: yakap.length,
  confirmed: result.matches.confirmed.length,
  duplicates: result.matches.duplicates.length,
  conflicts: result.matches.conflicts.length,
  notInAlpha: result.report.notInAlphaCount,
  uncertain: result.matches.uncertain.length,
  notInYakap: result.report.notInYakapCount,
  matchedMemberNo: result.report.matchedMemberNo,
  C: result.report.C, D: result.report.D, E: result.report.E, F: result.report.F,
  G: result.report.G, H: result.report.H,
  classC: result.report.classCEnrolled, fpeYes: result.report.fpeYes,
  facilityTotal: result.report.E + result.report.classCEnrolled
};
assert.deepEqual(actual, {
  alphaRows: 10206, yakapRows: 14103, confirmed: 9151, duplicates: 4, conflicts: 4,
  notInAlpha: 4948, uncertain: 233, notInYakap: 1055, matchedMemberNo: 862,
  C: 2692, D: 5597, E: 8289, F: 81.22, G: 1917, H: 18.78,
  classC: 0, fpeYes: 3337, facilityTotal: 8289
});
console.log('test:ref ok');

async function exists(path) {
  try { await access(path); return true; } catch { return false; }
}

async function localFile(path) {
  const buffer = await readFile(path);
  return { name: '', size: buffer.length, arrayBuffer: async () => buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) };
}

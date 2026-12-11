import { classifyFacility } from './facility.js';
import { normalizeName } from './normalizer.js';
import { calculateReport, reconcile } from './calculations.js';
import { matchRecords } from './matcher.js';
import { validateRecords } from './validation.js';
import { result, ruleMatches, ruleRank } from './facility.js';
import { editDistance, exactTiers, fuzzy, isConfirmed, matchOne, matchedRegistrationIds, qualifierCompatible,
  similarity, singleBest, tokenSort, candidate, uncertain } from './matcher.js';
import { facilitySort, percent } from './calculations.js';
import { duplicateIssues, groupBy, issue } from './validation.js';
import { buildMatcherIndex } from './matcher-index.js';

export function processEngine(payload, onProgress) {
  const { alpha, yakap, prescribedStrength, thresholds = {}, rules = [], noBadgeRanks = ['NUP'] } = payload;
  const matches = matchRecords(alpha, yakap, {
    ...thresholds, yakapBadgeColumn: thresholds.yakapBadgeColumn, onProgress
  });
  const issues = validateRecords(alpha, yakap, matches, noBadgeRanks);
  const report = calculateReport(alpha, yakap, matches, prescribedStrength, { rules });
  const reconciliation = reconcile(alpha, yakap, matches, report);
  return { alpha, yakap, matches, issues, report, reconciliation };
}

export function createProcessingWorker() {
  const functions = [normalizeName, classifyFacility, result, ruleMatches, ruleRank, calculateReport, reconcile, matchRecords, validateRecords, processEngine,
    similarity, editDistance, tokenSort, buildMatcherIndex, candidate, exactTiers, qualifierCompatible, uncertain,
    matchOne, singleBest, fuzzy, matchedRegistrationIds, isConfirmed, percent, facilitySort,
    duplicateIssues, groupBy, issue]
    .map(item => item.toString()).join('\n');
  const source = `'use strict';\nconst strongMismatch = 0.6;
const startsWith = ['CAMP', 'POLICE REGIONAL OFFICE'];
const contains = ['PNP', 'RMDU', 'REGIONAL MEDICAL AND DENTAL UNIT', 'NATIONAL POLICE'];\n${functions}\n
self.onmessage = event => {
  try {
    self.postMessage({ type: 'progress', value: 10, label: 'Matching records' });
    const result = processEngine(event.data, (value, label) => self.postMessage({ type: 'progress', value, label }));
    self.postMessage({ type: 'progress', value: 90, label: 'Checking integrity' });
    self.postMessage({ type: 'complete', result });
  } catch (error) {
    self.postMessage({ type: 'error', message: error instanceof Error ? error.message : String(error) });
  }
};`;
  const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
  return { worker: new Worker(url), release: () => URL.revokeObjectURL(url) };
}

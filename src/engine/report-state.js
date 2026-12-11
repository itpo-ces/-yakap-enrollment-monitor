import { calculateReport, reconcile } from './calculations.js';

export function createReportState(data, prescribedStrength, rules = [], pendingChanges = 0) {
  data = {
    matches: [], candidates: [], dependents: [], facilityOverrides: [],
    alpha: [], yakap: [], ...data
  };
  const primaryIds = new Set(data.matches.filter(match => match.isPrimary).map(match => match.yakapId));
  const duplicateIds = new Set(data.matches.filter(match => !match.isPrimary).map(match => match.yakapId));
  const dependentIds = new Set(data.dependents.map(item => item.yakapId));
  const confirmed = data.matches.filter(match => match.isPrimary);
  const duplicates = data.matches.filter(match => !match.isPrimary);
  const openCandidates = data.candidates.filter(candidate => candidate.status !== 'rejected'
    && !primaryIds.has(candidate.yakapId) && !dependentIds.has(candidate.yakapId));
  const candidateGroups = groupByYakap(openCandidates);
  const uncertain = [...candidateGroups.entries()].map(([yakapId, candidates]) => ({
    yakapId, alphaId: candidates[0].alphaId, candidateIds: candidates.map(item => item.alphaId),
    isPrimary: false, tier: candidates[0].tier || 'T9', reason: candidates[0].reason,
    score: candidates[0].score, flags: ['Uncertain match']
  }));
  const unresolvedIds = new Set([...primaryIds, ...duplicateIds, ...dependentIds, ...candidateGroups.keys()]);
  const unmatched = data.yakap.filter(record => !unresolvedIds.has(record.id))
    .map(record => ({ yakapId: record.id, candidateIds: [], reason: 'not found in PNP Alpha List', score: 0 }));
  const matches = { confirmed, duplicates, uncertain, unmatched, conflicts: [] };
  const report = calculateReport(data.alpha, data.yakap, matches, prescribedStrength, {
    rules, overrides: data.facilityOverrides, dependents: data.dependents
  });
  return { matches, report, reconciliation: reconcile(data.alpha, data.yakap, matches, report, pendingChanges) };
}

function groupByYakap(candidates) {
  const grouped = new Map();
  for (const candidate of candidates) {
    const list = grouped.get(candidate.yakapId) || [];
    list.push(candidate);
    grouped.set(candidate.yakapId, list);
  }
  return grouped;
}

export function reviewerValid(value) {
  const length = String(value || '').trim().length;
  return length >= 2 && length <= 60;
}

export function stableAlphaKey(record) {
  return record.badge ? `badge:${record.badge}` : `name:${record.key}:${record.nQual || ''}`;
}

export function stableYakapKey(record) {
  return `name:${record.key}:${record.nQual || ''}|pin:${record.memberPin || ''}|birth:${record.birthday || ''}`;
}

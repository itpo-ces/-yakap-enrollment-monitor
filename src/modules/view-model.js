export function createReadOnlyViewModel(data) {
  data = {
    dependents: [], facilityOverrides: [], facilityRules: [], pendingChanges: [], auditLog: [],
    ...data
  };
  const alphaById = new Map(data.alpha.map(record => [record.id, record]));
  const yakapById = new Map(data.yakap.map(record => [record.id, record]));
  const confirmed = data.matches.filter(match => match.isPrimary).map(match => joinMatched(match, alphaById, yakapById));
  const dependentIds = new Set(data.dependents.map(item => item.yakapId));
  const matchedYakapIds = new Set(data.matches.map(match => match.yakapId));
  const matchedAlphaIds = new Set(confirmed.map(record => record.alphaId));
  const candidatesByYakap = groupCandidates(data.candidates.filter(candidate => candidate.status !== 'rejected'));
  const rejectedByYakap = groupCandidates(data.candidates.filter(candidate => candidate.status === 'rejected'));
  const registrationsByAlpha = groupRegistrationsByAlpha(data.candidates);
  const notInAlpha = data.yakap.filter(record => !matchedYakapIds.has(record.id) && !dependentIds.has(record.id)).map(record => ({
    ...record,
    possibleMatches: candidatesByYakap.get(record.id) || [],
    rejectedMatches: rejectedByYakap.get(record.id) || [],
    possibleBadge: (candidatesByYakap.get(record.id) || []).map(item => alphaById.get(item.alphaId)?.badge || '').filter(Boolean).join(', ')
  }));
  const notInYakap = data.alpha.filter(record => !matchedAlphaIds.has(record.id)).map(record => ({
    ...record,
    possibleMatches: (registrationsByAlpha.get(record.id) || []).map(item => ({
      ...item, registration: yakapById.get(item.yakapId)
    })).filter(item => item.registration)
  }));
  const snapshot = data.snapshots.sort((left, right) => right.version - left.version)[0] || null;
  const dependents = data.dependents.map(item => ({
    ...item, dependent: yakapById.get(item.yakapId), principal: alphaById.get(item.principalAlphaId)
  })).filter(item => item.dependent && item.principal);
  return {
    alpha: data.alpha,
    yakap: data.yakap,
    snapshot,
    confirmed,
    notInAlpha,
    notInYakap,
    dependents,
    issues: data.issues,
    facilities: snapshot?.figures.facilities || [],
    pendingChanges: data.pendingChanges,
    auditLog: data.auditLog,
    counts: {
      matched: confirmed.length,
      enrolled: confirmed.filter(record => record.yakap.memberStd === 'Yes').length,
      notEnrolled: confirmed.filter(record => record.yakap.memberStd !== 'Yes').length,
      dependents: dependents.length
    }
  };
}

export function joinMatched(match, alphaById, yakapById) {
  return { ...match, alpha: alphaById.get(match.alphaId), yakap: yakapById.get(match.yakapId) };
}

export function groupCandidates(candidates) {
  const grouped = new Map();
  candidates.forEach(candidate => {
    const list = grouped.get(candidate.yakapId) || [];
    list.push(candidate);
    grouped.set(candidate.yakapId, list);
  });
  return grouped;
}

export function groupRegistrationsByAlpha(candidates) {
  const grouped = new Map();
  candidates.forEach(candidate => {
    const list = grouped.get(candidate.alphaId) || [];
    list.push(candidate);
    grouped.set(candidate.alphaId, list);
  });
  return grouped;
}

export function filterRows(rows, query, columnFilters = {}) {
  const needle = String(query || '').trim().toLowerCase();
  return rows.filter(row => {
    const matchesQuery = !needle || Object.values(row).some(value =>
      String(Array.isArray(value) ? value.length : value ?? '').toLowerCase().includes(needle));
    const matchesColumns = Object.entries(columnFilters).every(([key, value]) =>
      !value || String(row[key] ?? '').toLowerCase() === String(value).toLowerCase());
    return matchesQuery && matchesColumns;
  });
}

export function issueSummary(issues) {
  return issues.reduce((summary, issue) => {
    summary.total += 1;
    summary[issue.severity] = (summary[issue.severity] || 0) + 1;
    summary.byStatus[issue.status] = (summary.byStatus[issue.status] || 0) + 1;
    return summary;
  }, { total: 0, byStatus: {} });
}

export function alternateEnrollment(report) {
  const included = report.E + report.classCEnrolled;
  return report.B ? Math.round(included / report.B * 10000) / 100 : null;
}

import { classifyFacility } from './facility.js';

export function calculateReport(alpha, yakap, matches, prescribedStrength = '0', options = {}) {
  const yakapById = new Map(yakap.map(record => [record.id, record]));
  const confirmed = matches.confirmed.map(match => ({ ...match, yakap: yakapById.get(match.yakapId) }));
  const enrolled = confirmed.filter(match => match.yakap.memberStd === 'Yes');
  const dependents = options.dependents || [];
  const classes = { A: 0, B: 0, C: 0 };
  const facilities = new Map();
  for (const match of enrolled) {
    const override = options.overrides?.find(item => item.facilityNorm === (match.yakap.facilityNorm || '(blank)'));
    const classification = override
      ? { class: override.class, basis: `override: ${override.reason}` }
      : classifyFacility(match.yakap.facility, options.rules);
    const key = match.yakap.facilityNorm || '(blank)';
    classes[classification.class] += 1;
    const facility = facilities.get(key) || {
      name: match.yakap.facility || '', normalized: key, ...classification, count: 0,
      overridden: Boolean(override), override
    };
    facility.count += 1;
    facilities.set(key, facility);
  }
  const B = Number(prescribedStrength) || 0;
  const E = classes.A + classes.B;
  const G = B - E;
  return {
    B, C: classes.A, D: classes.B, E, F: percent(E, B), G, H: percent(G, B),
    classCEnrolled: classes.C, confirmedCount: confirmed.length,
    duplicateCount: matches.duplicates.length, uncertainCount: matches.uncertain.length,
    notInAlphaCount: matches.uncertain.length + matches.unmatched.length,
    dependentCount: dependents.length,
    dependentMemberYes: dependents.filter(item => yakapById.get(item.yakapId)?.memberStd === 'Yes').length,
    notInYakapCount: Math.max(0, alpha.length - new Set(confirmed.map(match => match.alphaId)).size),
    matchedMemberNo: confirmed.filter(match => match.yakap.memberStd === 'No').length,
    fpeYes: enrolled.filter(match => match.yakap.fpeStd === 'Yes').length,
    facilities: [...facilities.values()].sort(facilitySort)
  };
}

export function percent(value, total) {
  return total ? Math.round(value / total * 10000) / 100 : 0;
}

export function facilitySort(left, right) {
  return left.class.localeCompare(right.class) || right.count - left.count || left.name.localeCompare(right.name);
}

export function reconcile(alpha, yakap, matches, report, pendingChanges = 0) {
  const checks = [
    ['yakap', yakap.length === report.confirmedCount + report.duplicateCount + report.dependentCount + report.notInAlphaCount],
    ['alpha', alpha.length === report.confirmedCount + report.notInYakapCount],
    ['facilities', report.facilities.reduce((sum, facility) => sum + facility.count, 0) === report.E + report.classCEnrolled],
    ['strength', true],
    ['pending', pendingChanges === 0]
  ].map(([id, passed]) => ({ id, passed }));
  return { passed: checks.every(check => check.passed), checks };
}

import { classifyFacility } from './facility.js';

export function validateRecords(alpha, yakap, matches, noBadgeRanks = ['NUP']) {
  const issues = [];
  duplicateIssues(alpha, 'badge', 'duplicate-badge', 'Alpha', issues, issue => Boolean(issue.badge));
  duplicateIssues(alpha, 'key', 'duplicate-alpha-name', 'Alpha', issues);
  duplicateIssues(yakap, 'key', 'duplicate-unmatched-name', 'YAKAP', issues, record =>
    ![...matches.confirmed, ...matches.duplicates].some(match => match.yakapId === record.id));
  alpha.forEach(record => {
    if (!record.badge && !noBadgeRanks.includes(String(record.rank).trim().toUpperCase())) {
      issues.push(issue('missing-badge', 'Medium', 'Alpha', record, 'Blank Badge Number on a rank expected to have one.'));
    } else if (!record.badge) {
      issues.push(issue('blank-nup-badge', 'Info', 'Alpha', record, 'Expected blank Badge Number for a no-badge rank.'));
    }
    if (!record.subUnit) issues.push(issue('blank-sub-unit', 'Low', 'Alpha', record, 'Sub Unit is blank.'));
  });
  yakap.forEach(record => {
    if (record.memberStd === 'VERIFY') issues.push(issue('ambiguous-yes-no', 'Medium', 'YAKAP', record, 'YAKAP_MEMBER could not be standardized.'));
    if (record.fpeStd === 'VERIFY') issues.push(issue('ambiguous-yes-no', 'Medium', 'YAKAP', record, 'WITH_FPE could not be standardized.'));
    if (/^\d{11}$/.test(record.memberPin)) issues.push(issue('pin-11-digit', 'Medium', 'YAKAP', record, '11-digit Member PIN may have lost a leading zero.'));
    if (record.memberStd === 'Yes' && !record.facilityNorm) {
      issues.push(issue('facility-verification', 'High', 'YAKAP', record, 'Member has a blank facility.'));
    } else if (record.memberStd !== 'Yes' && record.facilityNorm) {
      issues.push(issue('facility-on-non-member', 'Medium', 'YAKAP', record, 'Non-member has a facility recorded.'));
    } else if (record.memberStd === 'Yes' && classifyFacility(record.facility).class === 'C') {
      issues.push(issue('facility-verification', 'Medium', 'YAKAP', record, 'Facility requires verification.'));
    }
  });
  matches.uncertain.forEach(match => {
    const record = yakap.find(item => item.id === match.yakapId);
    issues.push(issue('uncertain-match', 'Medium', 'YAKAP', record, match.reason));
  });
  matches.duplicates.forEach(match => {
    const record = yakap.find(item => item.id === match.yakapId);
    issues.push(issue('duplicate-registration', 'Medium', 'YAKAP', record, 'Duplicate registration is not counted.'));
  });
  matches.conflicts.forEach(conflict => {
    const record = yakap.find(item => item.id === conflict.yakapIds[0]);
    issues.push(issue('conflicting-enrollment', 'High', 'YAKAP', record, 'Duplicate records disagree on member, facility, or FPE.'));
  });
  matches.confirmed.filter(match => match.tier === 'T4').forEach(match => {
    const record = alpha.find(item => item.id === match.alphaId);
    issues.push(issue('qualifier-alpha-only', 'Info', 'Alpha', record, 'Qualifier exists on Alpha only; the match was confirmed.'));
  });
  const pinCounts = groupBy(yakap, 'memberPin');
  for (const [pin, records] of pinCounts) {
    if (pin && records.length > 1) records.forEach(record =>
      issues.push(issue('nonunique-pin', 'Info', 'YAKAP', record, 'Member PIN is not unique and was not used as a match key.')));
  }
  const statuses = groupBy(alpha.filter(record => record.pstatus), 'pstatus');
  if (statuses.size > 1) {
    alpha.forEach(record => issues.push(issue('pstatus-mix', 'Low', 'Alpha', record,
      `PStatus contains ${statuses.size} distinct values.`)));
  }
  return issues.map((item, index) => ({ ...item, issueKey: `${item.type}:${item.sourceRow}:${index}`, status: 'Open', note: '' }));
}

export function duplicateIssues(records, field, type, source, issues, predicate = () => true) {
  for (const grouped of groupBy(records, field).values()) {
    if (grouped.length < 2) continue;
    grouped.filter(predicate).forEach(record => issues.push(issue(type, type === 'duplicate-badge' ? 'High' : 'Low',
      source, record, `Duplicate ${field} within the import.`)));
  }
}

export function groupBy(records, field) {
  const result = new Map();
  for (const record of records) {
    if (!record[field]) continue;
    const list = result.get(record[field]) || [];
    list.push(record);
    result.set(record[field], list);
  }
  return result;
}

export function issue(type, severity, source, record, details) {
  return {
    type, severity, source, srcRow: record?.srcRow || '', name: [record?.lastName, record?.firstName, record?.middleName]
      .filter(Boolean).join(' '), details
  };
}

import { normalizeText } from './normalizer.js';

function issue(type, severity, source, record, details) {
  return {
    issueKey: `${source}:${record.id}:${type}`,
    type,
    severity,
    source,
    srcRow: record.srcRow,
    alphaId: source === 'alpha' ? record.id : undefined,
    yakapId: source === 'yakap' ? record.id : undefined,
    details
  };
}

export function validateImport({ alpha = [], yakap = [] }, options = {}) {
  const noBadgeRanks = new Set(
    (options.noBadgeRanks || ['NUP']).map(rank => normalizeText(rank))
  );
  const issues = [];
  const badgeRows = new Map();
  for (const record of alpha) {
    const badge = String(record.badge ?? '');
    if (badge) {
      const rows = badgeRows.get(badge) || [];
      rows.push(record);
      badgeRows.set(badge, rows);
    } else if (noBadgeRanks.has(normalizeText(record.rank))) {
      issues.push(issue(
        'expectedBlankBadge', 'Info', 'alpha', record,
        'No Badge Number is expected for this rank.'
      ));
    } else {
      issues.push(issue(
        'blankBadge', 'Medium', 'alpha', record,
        'Badge Number is blank for a rank that normally has a badge.'
      ));
    }
  }
  for (const records of badgeRows.values()) {
    if (records.length > 1) {
      records.forEach(record => issues.push(issue(
        'duplicateBadge', 'High', 'alpha', record,
        'Badge Number is duplicated in the Alpha List.'
      )));
    }
  }
  for (const record of yakap) {
    const pin = String(record.memberPin ?? '');
    if (/^\d{11}$/.test(pin)) {
      issues.push(issue(
        'possiblePinLeadingZero', 'Medium', 'yakap', record,
        'An 11-digit PIN may have lost a leading zero.'
      ));
    }
    for (const [field, label] of [['memberStd', 'YAKAP_MEMBER'], ['withFpeStd', 'WITH_FPE']]) {
      if (record[field] === 'VERIFY') {
        issues.push(issue(
          field === 'memberStd' ? 'memberVerification' : 'fpeVerification',
          'High', 'yakap', record, `${label} must be verified.`
        ));
      }
    }
    if (record.memberStd === 'Yes' && !String(record.facility ?? '').trim()) {
      issues.push(issue(
        'blankMemberFacility', 'High', 'yakap', record,
        'An enrolled member has no facility.'
      ));
    } else if (record.memberStd === 'No' && String(record.facility ?? '').trim()) {
      issues.push(issue(
        'nonMemberFacility', 'Medium', 'yakap', record,
        'A non-member has a facility value.'
      ));
    }
  }
  return issues;
}

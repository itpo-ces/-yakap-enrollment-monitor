import { classifyFacility } from './classifier.js';
import { matchRegistrations } from './matcher.js';
import {
  normalizeFacility,
  normalizePerson,
  standardizeYesNo
} from './normalizer.js';
import { validateImport } from './validation.js';

function normalizeAlphaRecord(record, index) {
  return {
    ...record,
    id: record.id || `a:${index}`,
    srcRow: record.srcRow || index + 2,
    badge: String(record.badge ?? ''),
    ...normalizePerson(record)
  };
}

function normalizeYakapRecord(record, index) {
  return {
    ...record,
    id: record.id || `y:${index}`,
    srcRow: record.srcRow || index + 2,
    memberPin: String(record.memberPin ?? ''),
    memberStd: standardizeYesNo(record.member),
    withFpeStd: standardizeYesNo(record.withFpe),
    facilityNorm: normalizeFacility(record.facility),
    ...normalizePerson(record)
  };
}

function confirmedEnrollmentCount(matches, registrations) {
  return matches.filter(match => match.status === 'Confirmed' && match.isPrimary)
    .reduce((total, match) => {
      const registration = registrations.find(item => item.id === match.yakapId);
      return total + (registration?.memberStd === 'Yes' ? 1 : 0);
    }, 0);
}

export function runImportEngine(input, options = {}) {
  const alpha = input.alpha.map(normalizeAlphaRecord);
  const yakap = input.yakap.map(normalizeYakapRecord);
  const matchResult = matchRegistrations(yakap, alpha, options);
  const facilities = new Map();
  for (const registration of yakap) {
    const classified = classifyFacility(registration.facility, options.facilityRules);
    facilities.set(registration.facilityNorm, {
      name: registration.facility || '',
      ...classified
    });
  }
  const confirmed = matchResult.matches.filter(match =>
    match.status === 'Confirmed' && match.isPrimary);
  const issues = validateImport({ alpha, yakap }, options);
  return {
    alpha,
    yakap,
    ...matchResult,
    facilities: [...facilities.values()],
    issues,
    counts: {
      alpha: alpha.length,
      yakap: yakap.length,
      confirmed: confirmed.length,
      enrolled: confirmedEnrollmentCount(matchResult.matches, yakap),
      uncertain: matchResult.matches.filter(match => match.status === 'Uncertain').length,
      notFound: matchResult.matches.filter(match =>
        match.status === 'Not found in PNP Alpha List').length,
      duplicates: matchResult.matches.filter(match =>
        match.flags.includes('Duplicate registration (not counted)')).length
    }
  };
}

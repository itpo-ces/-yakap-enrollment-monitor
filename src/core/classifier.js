import { normalizeFacility } from './normalizer.js';

export const DEFAULT_FACILITY_RULES = [
  { type: 'startsWith', pattern: 'CAMP', class: 'A', enabled: true },
  { type: 'contains', pattern: 'PNP', class: 'A', enabled: true },
  { type: 'contains', pattern: 'RMDU', class: 'A', enabled: true },
  { type: 'contains', pattern: 'REGIONAL MEDICAL AND DENTAL UNIT', class: 'A', enabled: true },
  { type: 'contains', pattern: 'NATIONAL POLICE', class: 'A', enabled: true },
  { type: 'startsWith', pattern: 'POLICE REGIONAL OFFICE', class: 'A', enabled: true }
];

function matchesRule(name, rule) {
  const pattern = normalizeFacility(rule.pattern);
  if (!pattern) return false;
  if (rule.type === 'exact') return name === pattern;
  if (rule.type === 'startsWith') return name.startsWith(pattern);
  return name.includes(pattern);
}

export function classifyFacility(name, rules = DEFAULT_FACILITY_RULES) {
  const normalized = normalizeFacility(name);
  if (normalized.length < 3 || /^[^A-Z0-9]*$/.test(normalized)) {
    return { class: 'C', basis: 'Blank or unidentifiable name', facilityNorm: normalized };
  }
  const match = rules.find(rule => rule.enabled !== false && matchesRule(normalized, rule));
  if (match) {
    return { class: match.class, basis: `${match.type}: ${match.pattern}`, facilityNorm: normalized };
  }
  const weakCamp = normalized.includes('CAMP');
  if (weakCamp) {
    return { class: 'C', basis: 'Weak CAMP keyword hit', facilityNorm: normalized };
  }
  return { class: 'B', basis: 'No PNP facility rule matched', facilityNorm: normalized };
}

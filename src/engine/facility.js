import { normalizeName } from './normalizer.js';

const startsWith = ['CAMP', 'POLICE REGIONAL OFFICE'];
const contains = ['PNP', 'RMDU', 'REGIONAL MEDICAL AND DENTAL UNIT', 'NATIONAL POLICE'];

export function classifyFacility(value, rules) {
  const normalized = normalizeName(value);
  if (!normalized || normalized.length < 3) return result('C', 'blank or too short');
  const weakCamp = normalized.includes('CAMP') && !normalized.startsWith('CAMP');
  if (weakCamp) return result('C', 'weak CAMP keyword');
  const custom = rules?.filter(rule => rule.enabled !== false).sort((a, b) => ruleRank(a.type) - ruleRank(b.type));
  if (custom) {
    const matched = custom.find(rule => ruleMatches(normalizeName(rule.pattern), normalized, rule.type));
    if (matched) return result(matched.class, `${matched.type} rule: ${matched.pattern}`);
  }
  if (startsWith.some(pattern => normalized.startsWith(pattern)) || contains.some(pattern => normalized.includes(pattern))) {
    return result('A', 'PNP facility keyword');
  }
  return result('B', 'named facility without PNP keyword');
}

export function ruleRank(type) {
  return ({ exact: 0, startsWith: 1, contains: 2 })[type] ?? 3;
}

export function ruleMatches(pattern, normalized, type) {
  if (!pattern) return false;
  if (type === 'exact') return normalized === pattern;
  if (type === 'startsWith') return normalized.startsWith(pattern);
  return normalized.includes(pattern);
}

export function result(className, basis) {
  return { class: className, basis };
}

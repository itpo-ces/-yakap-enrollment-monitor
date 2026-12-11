const strongMismatch = 0.6;
import { buildMatcherIndex } from './matcher-index.js';

export function tokenSort(value) {
  return value.split(' ').filter(Boolean).sort().join(' ');
}

export function similarity(left, right) {
  const a = tokenSort(String(left || ''));
  const b = tokenSort(String(right || ''));
  if (!a || !b) return 0;
  if (a === b) return 100;
  const distance = editDistance(a, b);
  return Math.round((1 - distance / Math.max(a.length, b.length)) * 100);
}

export function editDistance(left, right) {
  const row = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i += 1) {
    let diagonal = row[0];
    row[0] = i;
    for (let j = 1; j <= right.length; j += 1) {
      const previous = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, diagonal + (left[i - 1] === right[j - 1] ? 0 : 1));
      diagonal = previous;
    }
  }
  return row[right.length];
}

export function candidate(alpha, registration, tier, reason, score = 100) {
  return { yakapId: registration.id, alphaId: alpha.id, tier, reason, score, candidateIds: [alpha.id] };
}

export function exactTiers(alpha, registration) {
  const exact = alpha.filter(item => item.key === registration.key);
  if (!exact.length) return;
  const compatible = exact.filter(item => qualifierCompatible(item, registration));
  if (exact.length === 1) {
    const match = exact[0];
    if (match.nQual && !registration.nQual) return candidate(match, registration, 'T4', 'qualifier on Alpha only');
    if (registration.nQual && registration.nQual !== match.nQual) return uncertain(match, registration, 'T5', 'qualifier conflict');
    return candidate(match, registration, 'T1', 'normalized full name');
  }
  if (compatible.length === 1 && registration.nQual) return candidate(compatible[0], registration, 'T3', 'qualifier disambiguated duplicate name');
  return {
    yakapId: registration.id, candidateIds: exact.map(item => item.id), tier: 'T3',
    reason: 'multiple Alpha records share this name', score: 100
  };
}

export function qualifierCompatible(alpha, registration) {
  return alpha.nQual === registration.nQual || (alpha.nQual && !registration.nQual);
}

export function uncertain(alpha, registration, tier, reason, score = 100) {
  return { yakapId: registration.id, alphaId: alpha.id, candidateIds: [alpha.id], tier, reason, score };
}

export function matchOne(alpha, registration, options = {}) {
  const excluded = options.excluded || new Set();
  const index = options.index;
  const badgeMap = options.badgeMap;
  if (badgeMap && registration.badge) {
    const exact = badgeMap.get(String(registration.badge));
    if (exact) {
      const score = similarity([exact.nLast, exact.nFirst, exact.nMiddle].join(' '),
        [registration.nLast, registration.nFirst, registration.nMiddle].join(' '));
      return score < strongMismatch * 100
        ? uncertain(exact, registration, 'T0', 'badge match with strong name mismatch', score)
        : candidate(exact, registration, 'T0', 'mapped badge match', score);
    }
  }
  const exact = exactTiers(index ? index.exact(registration.key, excluded) : alpha, registration);
  if (exact) return exact;
  const compact = index ? index.compact(registration.ckey, excluded)
    : alpha.filter(item => item.ckey === registration.ckey);
  if (compact.length === 1) return candidate(compact[0], registration, 'T2', 'equal after removing spaces');
  const sameLastFirst = index ? index.lastFirst(registration.nLast, registration.nFirst, excluded)
    : alpha.filter(item => item.nLast === registration.nLast && item.nFirst === registration.nFirst);
  if (sameLastFirst.length) return fuzzy(singleBest(sameLastFirst, registration), registration, 'T6', 'middle name differs');
  const sameLastMiddle = (index ? index.lastMiddle(registration.nLast, registration.nMiddle, excluded)
    : alpha.filter(item => item.nLast === registration.nLast && item.nMiddle === registration.nMiddle))
    .map(item => ({ item, score: similarity(item.nFirst, registration.nFirst) }))
    .filter(item => item.score >= (options.firstNameThreshold ?? 85))
    .sort((left, right) => right.score - left.score);
  if (sameLastMiddle.length) return fuzzy(sameLastMiddle[0].item, registration, 'T7', 'similar first name', sameLastMiddle[0].score);
  const changedLast = index ? index.changedLast(registration, excluded)
    : alpha.filter(item => (item.nMiddle === registration.nLast && item.nFirst === registration.nFirst)
      || (item.nLast === registration.nMiddle && item.nFirst === registration.nFirst));
  if (changedLast.length) return fuzzy(changedLast[0], registration, 'T8', 'possible married or maiden-name change');
  const wholeName = [registration.nLast, registration.nFirst, registration.nMiddle].join(' ');
  const wholeRecords = index
    ? index.whole(registration, options.wholeNameThreshold ?? 85, excluded)
    : alpha.map((record, itemIndex) => ({ record, itemIndex, whole: tokenSort([record.nLast, record.nFirst, record.nMiddle].join(' ')) }));
  let wholeScore;
  for (const value of wholeRecords) {
    const item = value.record || value;
    const score = similarity(value.whole || [item.nLast, item.nFirst, item.nMiddle].join(' '), wholeName);
    if (!wholeScore || score > wholeScore.score) wholeScore = { item, score };
  }
  if (wholeScore?.score >= (options.wholeNameThreshold ?? 85)) {
    return fuzzy(wholeScore.item, registration, 'T9', 'whole-name similarity', wholeScore.score);
  }
  return { yakapId: registration.id, candidateIds: [], reason: 'not found in PNP Alpha List', score: 0 };
}

export function singleBest(records, registration) {
  return records.map(item => ({
    item, score: similarity(item.nMiddle, registration.nMiddle)
  })).sort((left, right) => right.score - left.score)[0].item;
}

export function fuzzy(alpha, registration, tier, reason, score = 85) {
  return uncertain(alpha, registration, tier, reason, score);
}

export function matchRecords(alpha, yakap, options = {}) {
  const index = buildMatcherIndex(alpha);
  const ordered = yakap.map((record, order) => ({ record, order }))
    .sort((left, right) => Number(right.record.memberStd === 'Yes') - Number(left.record.memberStd === 'Yes')
      || left.order - right.order);
  const badgeMap = options.yakapBadgeColumn ? new Map(alpha.map(record => [String(record.badge), record])) : undefined;
  const matchedAlphaIds = new Set();
  const provisional = ordered.map(({ record }, orderIndex) => {
    const reportProgress = () => {
      if (orderIndex % 250 === 0 || orderIndex === ordered.length - 1) {
        options.onProgress?.(10 + Math.round(((orderIndex + 1) / ordered.length) * 70),
          `Matching records ${orderIndex + 1} of ${ordered.length}`);
      }
    };
    let match = matchOne(alpha, record, { ...options, badgeMap, index, excluded: matchedAlphaIds });
    if (isConfirmed(match)) {
      matchedAlphaIds.add(match.alphaId);
      reportProgress();
      return { ...match, registration: record };
    }
    if (!match.candidateIds.length) {
      const possibleDuplicate = matchOne(alpha, record, {
        ...options, badgeMap, index, excluded: new Set()
      });
      if (isConfirmed(possibleDuplicate)) {
        match = { ...possibleDuplicate, reason: 'possible duplicate of an already-matched person' };
      }
    }
    reportProgress();
    return { ...match, registration: record };
  });
  const groups = new Map();
  provisional.filter(item => isConfirmed(item)).forEach(item => {
    const list = groups.get(item.alphaId) || [];
    list.push(item);
    groups.set(item.alphaId, list);
  });
  const confirmed = [];
  const duplicates = [];
  const conflicts = [];
  for (const list of groups.values()) {
    list.sort((left, right) => Number(right.registration.memberStd === 'Yes') - Number(left.registration.memberStd === 'Yes')
      || left.registration.srcRow - right.registration.srcRow);
    confirmed.push({ ...list[0], isPrimary: true, basis: 'auto', flags: [] });
    for (const duplicate of list.slice(1)) duplicates.push({
      ...duplicate, isPrimary: false, basis: 'auto', flags: ['Duplicate registration (not counted)']
    });
    if (list.some(item => item.registration.memberStd !== list[0].registration.memberStd
      || item.registration.facilityNorm !== list[0].registration.facilityNorm
      || item.registration.fpeStd !== list[0].registration.fpeStd)) {
      conflicts.push({ alphaId: list[0].alphaId, yakapIds: list.map(item => item.yakapId) });
    }
  }
  const uncertain = provisional.filter(item => item.alphaId && !isConfirmed(item) || item.candidateIds.length && !isConfirmed(item))
    .map(item => ({ ...item, isPrimary: false, flags: ['Uncertain match'] }));
  const unmatched = provisional.filter(item => !item.alphaId && !item.candidateIds.length);
  return { confirmed, duplicates, conflicts, uncertain, unmatched };
}

export function isConfirmed(match) {
  return ['T0', 'T1', 'T2', 'T3', 'T4'].includes(match.tier) && match.alphaId;
}

export function matchedRegistrationIds(matches) {
  return new Set([...matches.confirmed, ...matches.duplicates].map(item => item.yakapId));
}

import { normalizePerson } from './normalizer.js';

const DEFAULT_THRESHOLD = 85;

function normalized(record) {
  return record.nLast !== undefined ? record : { ...record, ...normalizePerson(record) };
}

function sameBase(left, right) {
  return left.nLast === right.nLast
    && left.nFirst === right.nFirst
    && left.nMiddle === right.nMiddle;
}

function sameCompact(left, right) {
  return left.ckey && left.ckey === right.ckey;
}

function tokenSort(name) {
  return name.split(' ').filter(Boolean).sort().join(' ');
}

function editDistance(left, right) {
  const previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
    let diagonal = previous[0];
    previous[0] = leftIndex;
    for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
      const saved = previous[rightIndex];
      const change = left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1;
      previous[rightIndex] = Math.min(
        previous[rightIndex] + 1,
        previous[rightIndex - 1] + 1,
        diagonal + change
      );
      diagonal = saved;
    }
  }
  return previous[right.length];
}

export function nameSimilarity(left, right) {
  const first = tokenSort(left);
  const second = tokenSort(right);
  const length = Math.max(first.length, second.length);
  if (!length) return 100;
  return Math.round((1 - editDistance(first, second) / length) * 100);
}

function qualifierResult(registration, candidates) {
  if (!candidates.length) return null;
  const exactQualifier = candidates.filter(candidate => candidate.nQual === registration.nQual);
  if (exactQualifier.length === 1) {
    return {
      alphaId: exactQualifier[0].id,
      status: candidates.length === 1 ? 'Confirmed' : 'Confirmed',
      tier: candidates.length === 1 ? 'T1' : 'T3',
      reason: candidates.length === 1 ? 'Normalized names exactly match' : 'Qualifier disambiguated duplicate name'
    };
  }
  if (candidates.length === 1 && !registration.nQual && candidates[0].nQual) {
    return {
      alphaId: candidates[0].id, status: 'Confirmed', tier: 'T4',
      reason: 'Qualifier appears on Alpha only'
    };
  }
  if (registration.nQual) {
    return {
      alphaId: exactQualifier[0]?.id || candidates[0].id,
      candidates: candidates.map(candidate => candidate.id),
      status: 'Uncertain', tier: 'T5', reason: 'Qualifier conflict'
    };
  }
  return {
    candidates: candidates.map(candidate => candidate.id),
    status: 'Uncertain', tier: 'T3', reason: 'Multiple Alpha records share this name'
  };
}

function resultFor(registration, personnel, threshold) {
  if (registration.badge) {
    const badgeCandidates = personnel.filter(candidate =>
      String(candidate.badge ?? '') === String(registration.badge));
    if (badgeCandidates.length === 1) {
      const candidate = badgeCandidates[0];
      const wholeName = [registration.nLast, registration.nFirst, registration.nMiddle].join(' ');
      const candidateName = [candidate.nLast, candidate.nFirst, candidate.nMiddle].join(' ');
      const score = nameSimilarity(wholeName, candidateName);
      return score >= threshold
        ? {
          alphaId: candidate.id, status: 'Confirmed', tier: 'T0',
          reason: 'Exact badge and compatible names', score
        }
        : {
          alphaId: candidate.id, candidates: [candidate.id], status: 'Uncertain',
          tier: 'T0', reason: 'Exact badge but names differ strongly', score
        };
    }
  }
  const exact = personnel.filter(candidate => sameBase(registration, candidate));
  const exactResult = qualifierResult(registration, exact);
  if (exactResult) return exactResult;

  const compact = personnel.filter(candidate => sameCompact(registration, candidate));
  if (compact.length === 1) {
    const qualifier = qualifierResult(registration, compact);
    if (qualifier && qualifier.status !== 'Confirmed') return qualifier;
    return {
      alphaId: compact[0].id, status: 'Confirmed', tier: 'T2',
      reason: 'Names match after removing spaces'
    };
  }
  if (compact.length > 1) {
    return {
      candidates: compact.map(candidate => candidate.id), status: 'Uncertain',
      tier: 'T3', reason: 'Multiple Alpha records share the compact name'
    };
  }

  const sameLastFirst = personnel.filter(candidate =>
    candidate.nLast === registration.nLast && candidate.nFirst === registration.nFirst);
  if (sameLastFirst.length) {
    return {
      candidates: sameLastFirst.map(candidate => candidate.id), status: 'Uncertain',
      tier: 'T6', reason: 'Middle name is missing, truncated, or different'
    };
  }

  const sameLastMiddle = personnel.filter(candidate =>
    candidate.nLast === registration.nLast && candidate.nMiddle === registration.nMiddle);
  const firstMatches = sameLastMiddle.map(candidate => ({
    candidate,
    score: nameSimilarity(candidate.nFirst, registration.nFirst)
  })).filter(item => item.score >= threshold
    || candidateStartsWith(item.candidate.nFirst, registration.nFirst));
  if (firstMatches.length) {
    const best = firstMatches.sort((left, right) => right.score - left.score)[0];
    return {
      alphaId: best.candidate.id, candidates: firstMatches.map(item => item.candidate.id),
      status: 'Uncertain', tier: 'T7', reason: 'First name is similar',
      score: Math.max(best.score, threshold)
    };
  }

  const swapped = personnel.filter(candidate =>
    candidate.nFirst === registration.nFirst
    && (candidate.nLast === registration.nMiddle || candidate.nMiddle === registration.nLast));
  if (swapped.length) {
    return {
      candidates: swapped.map(candidate => candidate.id), status: 'Uncertain',
      tier: 'T8', reason: 'Possible married or maiden name change'
    };
  }

  const wholeName = [registration.nLast, registration.nFirst, registration.nMiddle].join(' ');
  const similar = personnel.map(candidate => ({
    candidate,
    score: nameSimilarity(
      [candidate.nLast, candidate.nFirst, candidate.nMiddle].join(' '),
      wholeName
    )
  })).filter(item => item.score >= threshold).sort((left, right) => right.score - left.score);
  if (similar.length) {
    return {
      candidates: similar.map(item => item.candidate.id),
      alphaId: similar[0].candidate.id, status: 'Uncertain', tier: 'T9',
      reason: 'Whole-name similarity meets threshold', score: similar[0].score
    };
  }
  return { status: 'Not found in PNP Alpha List', reason: 'No matching tier' };
}

function candidateStartsWith(alphaName, yakapName) {
  const longer = alphaName.length >= yakapName.length ? alphaName : yakapName;
  const shorter = alphaName.length >= yakapName.length ? yakapName : alphaName;
  return shorter.length >= 3 && longer.startsWith(shorter) && longer.length - shorter.length <= 2;
}

export function matchRegistrations(registrations, personnel, options = {}) {
  const threshold = options.threshold ?? DEFAULT_THRESHOLD;
  const normalizedPersonnel = personnel.map(normalized);
  const matches = registrations.map(registration => {
    const record = normalized(registration);
    return {
      yakapId: registration.id,
      ...resultFor(record, normalizedPersonnel, threshold),
      isPrimary: false,
      flags: []
    };
  });

  const groups = new Map();
  matches.filter(match => match.status === 'Confirmed' && match.alphaId).forEach(match => {
    const group = groups.get(match.alphaId) || [];
    group.push(match);
    groups.set(match.alphaId, group);
  });
  for (const group of groups.values()) {
    const sorted = [...group].sort((left, right) => {
      const leftRecord = registrations.find(record => record.id === left.yakapId);
      const rightRecord = registrations.find(record => record.id === right.yakapId);
      return (rightRecord.memberStd === 'Yes') - (leftRecord.memberStd === 'Yes');
    });
    sorted[0].isPrimary = true;
    for (const duplicate of sorted.slice(1)) {
      duplicate.flags.push('Duplicate registration (not counted)');
    }
    const enrollmentValues = new Set(group.map(match => {
      const record = registrations.find(item => item.id === match.yakapId);
      return `${record.memberStd}|${record.facility || ''}|${record.withFpeStd || ''}`;
    }));
    if (enrollmentValues.size > 1) group.forEach(match => match.flags.push('Conflicting enrollment records'));
  }
  return { matches };
}

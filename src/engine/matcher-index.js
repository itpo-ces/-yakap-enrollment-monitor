export function buildMatcherIndex(alpha) {
  const byKey = new Map();
  const byCompact = new Map();
  const byLastFirst = new Map();
  const byLastMiddle = new Map();
  const byFirstMiddle = new Map();
  const byFirstLast = new Map();
  const byBigram = new Map();
  const records = alpha.map((record, index) => {
    const whole = tokenSortName([record.nLast, record.nFirst, record.nMiddle].join(' '));
    const item = { record, index, whole, grams: gramCounts(whole) };
    push(byKey, record.key, item);
    push(byCompact, record.ckey, item);
    push(byLastFirst, `${record.nLast}|${record.nFirst}`, item);
    push(byLastMiddle, `${record.nLast}|${record.nMiddle}`, item);
    push(byFirstMiddle, `${record.nFirst}|${record.nMiddle}`, item);
    push(byFirstLast, `${record.nFirst}|${record.nLast}`, item);
    for (const gram of item.grams.keys()) push(byBigram, gram, item);
    return item;
  });

  function push(map, key, value) {
    const values = map.get(key) || [];
    values.push(value);
    map.set(key, values);
  }

  function tokenSortName(value) {
    return value.split(' ').filter(Boolean).sort().join(' ');
  }

  function gramCounts(value) {
    const counts = new Map();
    for (let index = 0; index < value.length - 1; index += 1) {
      const gram = value.slice(index, index + 2);
      counts.set(gram, (counts.get(gram) || 0) + 1);
    }
    return counts;
  }

  function available(items, excluded) {
    return (items || []).filter(item => !excluded.has(item.record.id)).map(item => item.record);
  }

  function maxDistance(length, threshold) {
    let distance = Math.floor(length * (1 - threshold / 100));
    while (distance < length && Math.round((1 - distance / length) * 100) >= threshold) distance += 1;
    return distance - 1;
  }

  function changedCandidates(registration, excluded) {
    const first = `${registration.nFirst}|${registration.nLast}`;
    const second = `${registration.nFirst}|${registration.nMiddle}`;
    const unique = new Map();
    for (const item of [...(byFirstMiddle.get(first) || []), ...(byFirstLast.get(second) || [])]) {
      unique.set(item.index, item);
    }
    return available([...unique.values()].sort((left, right) => left.index - right.index), excluded);
  }

  function wholeCandidates(registration, threshold, excluded) {
    const whole = tokenSortName([registration.nLast, registration.nFirst, registration.nMiddle].join(' '));
    const grams = gramCounts(whole);
    const counts = new Map();
    for (const [gram, queryCount] of grams) {
      for (const item of byBigram.get(gram) || []) {
        if (excluded.has(item.record.id)) continue;
        const overlap = Math.min(queryCount, item.grams.get(gram));
        counts.set(item.index, (counts.get(item.index) || 0) + overlap);
      }
    }
    const selected = [];
    const candidates = new Set();
    for (const index of counts.keys()) candidates.add(index);
    const shortDistance = maxDistance(whole.length, threshold);
    if (shortDistance >= 1 && whole.length <= 3) {
      for (const item of records) candidates.add(item.index);
    }
    for (const index of candidates) {
      const item = records[index];
      if (excluded.has(item.record.id)) continue;
      const maxLength = Math.max(whole.length, item.whole.length);
      if (!maxLength) continue;
      const distance = maxDistance(maxLength, threshold);
      if (Math.abs(whole.length - item.whole.length) > distance) continue;
      const totalGrams = Math.max(0, whole.length - 1) + Math.max(0, item.whole.length - 1);
      const minimumOverlap = Math.ceil((totalGrams - 4 * distance) / 2);
      if (minimumOverlap <= 0 || (counts.get(item.index) || 0) >= minimumOverlap) selected.push(item);
    }
    return selected.sort((left, right) => left.index - right.index);
  }

  return {
    exact: (key, excluded) => available(byKey.get(key), excluded),
    compact: (key, excluded) => available(byCompact.get(key), excluded),
    lastFirst: (last, first, excluded) => available(byLastFirst.get(`${last}|${first}`), excluded),
    lastMiddle: (last, middle, excluded) => available(byLastMiddle.get(`${last}|${middle}`), excluded),
    changedLast: changedCandidates,
    whole: wholeCandidates
  };
}

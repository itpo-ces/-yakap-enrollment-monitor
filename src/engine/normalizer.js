const qualifiers = new Set(['JR', 'SR', 'II', 'III', 'IV', 'VI', '2ND', '3RD']);
const yesValues = new Set(['YES', 'Y', 'TRUE', '1']);
const noValues = new Set(['NO', 'N', 'FALSE', '0']);

export function normalizeName(value) {
  const text = String(value ?? '').replace(/Ñ/gi, 'N').replace(/Ǫ/gi, 'Q').normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase().replace(/[^A-Z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
  return text;
}

export function extractQualifier(...values) {
  let qualifier = '';
  const cleaned = values.map(value => {
    const normalized = normalizeName(value);
    const parts = normalized.split(' ');
    const last = parts.at(-1);
    if (!qualifiers.has(last)) return { normalized, text: normalized };
    qualifier = qualifier || last;
    return { normalized, text: parts.slice(0, -1).join(' ') };
  });
  return { qualifier, cleaned: cleaned.map(item => item.text) };
}

export function normalizeYesNo(value) {
  const normalized = String(value ?? '').trim().toUpperCase();
  if (yesValues.has(normalized)) return 'Yes';
  if (noValues.has(normalized)) return 'No';
  return 'VERIFY';
}

export function normalizeAlphaRecord(row, index) {
  const { qualifier, cleaned } = extractQualifier(row.lastName, row.firstName, row.middleName);
  const explicit = normalizeName(row.qualifier);
  const nQual = explicit === 'N A' || explicit === 'NA' ? '' : explicit || qualifier;
  const srcRow = row.srcRow || index;
  return {
    ...row, id: row.id || `a:${srcRow}`, srcRow, badge: String(row.badge ?? ''),
    nLast: cleaned[0], nFirst: cleaned[1], nMiddle: cleaned[2], nQual,
    key: [cleaned[0], cleaned[1], cleaned[2]].join('|'),
    ckey: `${cleaned[0]}${cleaned[1]}${cleaned[2]}`.replace(/\s/g, '')
  };
}

export function normalizeYakapRecord(row, index) {
  const { qualifier, cleaned } = extractQualifier(row.lastName, row.firstName, row.middleName);
  const srcRow = row.srcRow || index;
  return {
    ...row, id: row.id || `y:${srcRow}`, srcRow,
    memberPin: String(row.memberPin ?? ''), memberStd: normalizeYesNo(row.member ?? row.memberStd),
    fpeStd: normalizeYesNo(row.withFpe ?? row.fpeStd),
    facilityNorm: normalizeName(row.facility), nLast: cleaned[0], nFirst: cleaned[1],
    nMiddle: cleaned[2], nQual: qualifier, key: [cleaned[0], cleaned[1], cleaned[2]].join('|'),
    ckey: `${cleaned[0]}${cleaned[1]}${cleaned[2]}`.replace(/\s/g, '')
  };
}

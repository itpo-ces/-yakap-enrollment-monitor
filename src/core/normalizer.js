const QUALIFIERS = ['JR', 'SR', 'II', 'III', 'IV', 'VI', '2ND', '3RD'];
const SPECIAL_CHARACTERS = {
  'Ǫ': 'Q',
  'Ƣ': 'Q',
  'Ø': 'O',
  'Ł': 'L',
  'Đ': 'D',
  'Ð': 'D',
  'Æ': 'AE',
  'Œ': 'OE'
};

/** @returns {string} */
export function normalizeText(value) {
  return String(value ?? '')
    .toUpperCase()
    .replace(/[ǪƢØŁĐÐÆŒ]/g, character => SPECIAL_CHARACTERS[character])
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function takeQualifier(value) {
  const normalized = normalizeText(value);
  for (const qualifier of QUALIFIERS) {
    const suffix = new RegExp(` ${qualifier}$`);
    if (normalized.endsWith(qualifier) && (normalized === qualifier || suffix.test(normalized))) {
      return [normalized.slice(0, -qualifier.length).trim(), qualifier];
    }
  }
  return [normalized, ''];
}

/** @returns {{ nLast: string, nFirst: string, nMiddle: string, nQual: string, key: string, ckey: string }} */
export function normalizePerson(person = {}) {
  const [lastName, lastQualifier] = takeQualifier(person.lastName);
  const [firstName, firstQualifier] = takeQualifier(person.firstName);
  const [middleName, middleQualifier] = takeQualifier(person.middleName);
  const explicitQualifier = normalizeText(person.qualifier);
  const qualifiers = [
    firstQualifier, lastQualifier, middleQualifier,
    explicitQualifier === 'N A' ? '' : explicitQualifier
  ].filter(Boolean).sort().join(', ');
  const nLast = lastName === 'N A' ? '' : lastName;
  const nFirst = firstName === 'N A' ? '' : firstName;
  const nMiddle = ['N A', 'NA'].includes(middleName) ? '' : middleName;
  const key = [nLast, nFirst, nMiddle].join('|');
  return {
    nLast,
    nFirst,
    nMiddle,
    nQual: qualifiers,
    key,
    ckey: key.replace(/[| ]/g, '')
  };
}

/** @returns {'Yes'|'No'|'VERIFY'} */
export function standardizeYesNo(value) {
  const normalized = normalizeText(value);
  if (['YES', 'Y', 'TRUE', '1'].includes(normalized)) return 'Yes';
  if (['NO', 'N', 'FALSE', '0'].includes(normalized)) return 'No';
  return 'VERIFY';
}

/** @returns {string} */
export function normalizeFacility(value) {
  return normalizeText(value);
}

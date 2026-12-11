import { normalizeText } from './normalizer.js';

export const COLUMN_FIELDS = {
  alpha: {
    rank: 'Rank',
    lastName: 'Last Name',
    firstName: 'First Name',
    middleName: 'Middle Name',
    qualifier: 'Qualifier',
    badge: 'Badge Number',
    pstatus: 'PStatus',
    subUnit: 'Sub Unit'
  },
  yakap: {
    memberPin: 'MEMBER_PIN',
    firstName: 'FIRSTNAME',
    middleName: 'MIDDLENAME',
    lastName: 'LASTNAME',
    sex: 'SEX',
    birthday: 'BIRTHDAY',
    barangay: 'BGY_NAME',
    municipality: 'MUN_NAME',
    province: 'PROV_NAME',
    maritalStatus: 'MARI',
    employer: 'EMP_NAME',
    member: 'YAKAP_MEMBER',
    facility: 'YAKAP_FACILITY_NAME',
    withFpe: 'WITH_FPE'
  }
};

const REQUIRED_FIELDS = {
  alpha: ['lastName', 'firstName', 'middleName'],
  yakap: ['lastName', 'firstName', 'middleName', 'memberPin', 'member', 'facility', 'withFpe']
};

function headerKey(value) {
  return normalizeText(value).replace(/ /g, '');
}

export function detectColumnMap(kind, headers) {
  const fields = COLUMN_FIELDS[kind];
  if (!fields) throw new Error(`Unknown import kind: ${kind}`);
  const headerIndexes = new Map();
  headers.forEach((header, index) => {
    const key = headerKey(header);
    if (key && !headerIndexes.has(key)) headerIndexes.set(key, index);
  });
  const mapping = {};
  for (const [field, header] of Object.entries(fields)) {
    const index = headerIndexes.get(headerKey(header));
    if (index !== undefined) mapping[field] = index;
  }
  return mapping;
}

export function missingRequiredColumns(kind, mapping) {
  const required = REQUIRED_FIELDS[kind];
  if (!required) throw new Error(`Unknown import kind: ${kind}`);
  return required.filter(field => !Number.isInteger(mapping[field]));
}

export function rowsFromMatrix(kind, matrix, mapping = detectColumnMap(kind, matrix[0] || [])) {
  const fields = COLUMN_FIELDS[kind];
  if (!fields) throw new Error(`Unknown import kind: ${kind}`);
  if (missingRequiredColumns(kind, mapping).length) {
    throw new Error('Required columns must be mapped before processing.');
  }
  return matrix.slice(1).map((cells, index) => {
    const row = { srcRow: index + 2 };
    for (const field of Object.keys(fields)) {
      if (mapping[field] !== undefined) row[field] = String(cells[mapping[field]] ?? '');
    }
    return row;
  });
}

export function parseCsvText(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const source = String(text).replace(/^\uFEFF/, '');
  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (quoted) {
      if (character === '"' && source[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        cell += character;
      }
    } else if (character === '"') {
      quoted = true;
    } else if (character === ',') {
      row.push(cell);
      cell = '';
    } else if (character === '\n') {
      row.push(cell);
      if (row.some(value => value !== '')) rows.push(row);
      row = [];
      cell = '';
    } else if (character !== '\r') {
      cell += character;
    }
  }
  if (quoted) throw new Error('CSV contains an unterminated quoted field.');
  if (cell !== '' || row.length) {
    row.push(cell);
    if (row.some(value => value !== '')) rows.push(row);
  }
  return rows;
}

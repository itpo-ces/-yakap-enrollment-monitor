export const fieldDefinitions = {
  alpha: {
    rank: ['rank'], lastName: ['lastname'], firstName: ['firstname'], middleName: ['middlename'],
    qualifier: ['qualifier'], badge: ['badgenumber'], pstatus: ['pstatus'], subUnit: ['subunit']
  },
  yakap: {
    memberPin: ['memberpin'], firstName: ['firstname'], middleName: ['middlename'], lastName: ['lastname'],
    sex: ['sex'], birthday: ['birthday'], barangay: ['bgyname'], municipality: ['munname'], province: ['provname'],
    maritalStatus: ['mari'], employer: ['empname'], member: ['yakapmember'], facility: ['yakapfacilityname'],
    withFpe: ['withfpe'], badge: ['badgenumber']
  }
};

export const requiredFields = {
  alpha: ['lastName', 'firstName', 'middleName'],
  yakap: ['lastName', 'firstName', 'middleName', 'memberPin', 'member', 'facility', 'withFpe']
};

export function canonicalHeader(value) {
  return String(value ?? '').toLowerCase().replace(/[\s_-]+/g, '').trim();
}

export function detectColumnMap(headers, kind) {
  const normalized = headers.map(canonicalHeader);
  const map = {};
  for (const [field, aliases] of Object.entries(fieldDefinitions[kind])) {
    const index = normalized.findIndex(header => aliases.includes(header));
    if (index >= 0) map[field] = index;
  }
  return { map, missing: requiredFields[kind].filter(field => map[field] === undefined) };
}

export function rowsFromMatrix(matrix, map) {
  const rows = [];
  for (let index = 1; index < matrix.length; index += 1) {
    const source = matrix[index];
    if (!source?.some(cell => String(cell ?? '').trim())) continue;
    const row = { srcRow: index + 1 };
    for (const [field, column] of Object.entries(map)) row[field] = cellText(source[Number(column)]);
    rows.push(row);
  }
  return rows;
}

export function cellText(value) {
  if (value instanceof Date && !Number.isNaN(value.valueOf())) return value.toISOString().slice(0, 10);
  return value === null || value === undefined ? '' : String(value);
}

export async function parseWorkbook(file) {
  if (globalThis.XLSX === undefined) throw new Error('The workbook parser is unavailable. Rebuild the app and try again.');
  const data = await file.arrayBuffer();
  const workbook = XLSX.read(data, { type: 'array', cellDates: true, raw: true });
  const first = workbook.SheetNames[0];
  if (!first) throw new Error('The workbook has no worksheets.');
  const matrix = XLSX.utils.sheet_to_json(workbook.Sheets[first], { header: 1, defval: '', raw: true });
  if (!matrix.length) throw new Error('The first worksheet is empty.');
  return { headers: matrix[0].map(cellText), matrix, sheetName: first };
}

export async function importHash(file) {
  if (!globalThis.crypto?.subtle) throw new Error('Secure file hashing is unavailable in this browser.');
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyFacility } from '../core/classifier.js';
import { runImportEngine } from '../core/engine.js';
import { matchRegistrations } from '../core/matcher.js';
import {
  detectColumnMap,
  missingRequiredColumns,
  parseCsvText,
  rowsFromMatrix
} from '../core/parser.js';
import {
  normalizePerson,
  normalizeText,
  standardizeYesNo
} from '../core/normalizer.js';
import { validateImport } from '../core/validation.js';

const alpha = (id, values = {}) => {
  const source = {
  rank: 'PO1',
  lastName: 'Dela Cruz',
  firstName: 'Juan',
  middleName: 'Santos',
  qualifier: '',
  badge: `A${id}`,
    ...values
  };
  return { id, ...source, ...normalizePerson(source) };
};

const yakap = (id, values = {}) => {
  const source = {
  lastName: 'Dela Cruz',
  firstName: 'Juan',
  middleName: 'Santos',
  memberPin: `000${id}`,
  memberStd: 'Yes',
  withFpeStd: 'No',
    ...values
  };
  return { id, ...source, ...normalizePerson(source) };
};

test('normalization preserves strings and extracts trailing qualifiers', () => {
  assert.equal(normalizeText('  Ǫuintín Ñuñez  '), 'QUINTIN NUNEZ');
  const person = normalizePerson({
    lastName: 'de la Cruz, Jr.',
    firstName: 'José III',
    middleName: 'N/A'
  });
  assert.deepEqual(
    [person.nLast, person.nFirst, person.nMiddle, person.nQual],
    ['DE LA CRUZ', 'JOSE', '', 'III, JR']
  );
  assert.equal(standardizeYesNo(' 1 '), 'Yes');
  assert.equal(standardizeYesNo('FALSE'), 'No');
  assert.equal(standardizeYesNo(''), 'VERIFY');
});

test('column mapping ignores case, spaces, underscores, and unnamed columns', () => {
  const headers = ['', 'Last_Name', 'FIRST NAME', 'Middle Name', 'Badge Number'];
  const map = detectColumnMap('alpha', headers);
  assert.deepEqual(map, { lastName: 1, firstName: 2, middleName: 3, badge: 4 });
  assert.deepEqual(missingRequiredColumns('alpha', map), []);
  assert.deepEqual(
    missingRequiredColumns('yakap', { lastName: 1, firstName: 2 }),
    ['middleName', 'memberPin', 'member', 'facility', 'withFpe']
  );
});

test('CSV parser handles quotes and creates text-preserving mapped rows', () => {
  const matrix = parseCsvText(
    'LAST NAME,FIRST NAME,MIDDLE NAME,MEMBER_PIN,YAKAP_MEMBER,YAKAP_FACILITY_NAME,WITH_FPE\r\n'
    + '"Cruz, De La","Ana","M","00123","Yes","Clinic","No"\r\n'
  );
  const [row] = rowsFromMatrix('yakap', matrix, {
    lastName: 0, firstName: 1, middleName: 2, memberPin: 3,
    member: 4, facility: 5, withFpe: 6
  });
  assert.equal(row.lastName, 'Cruz, De La');
  assert.equal(row.memberPin, '00123');
  assert.equal(row.srcRow, 2);
});

test('exact names and compact-name variants confirm; uncertain tiers never confirm', () => {
  const personnel = [
    alpha('1'),
    alpha('2', { lastName: 'delacruz', firstName: 'Maria', middleName: 'Santos' })
  ];
  const result = matchRegistrations([
    yakap('1'),
    yakap('2', { firstName: 'Jua', middleName: 'Santos' }),
    yakap('3', { lastName: 'delacruz', middleName: 'Santos', firstName: 'Maria' })
  ], personnel);
  assert.equal(result.matches[0].tier, 'T1');
  assert.equal(result.matches[0].status, 'Confirmed');
  assert.equal(result.matches[1].tier, 'T7');
  assert.equal(result.matches[1].status, 'Uncertain');
  assert.equal(result.matches[2].tier, 'T1');
});

test('qualifiers disambiguate duplicates and conflicts remain uncertain', () => {
  const personnel = [
    alpha('1', { qualifier: 'JR' }),
    alpha('2', { qualifier: 'SR' })
  ];
  const result = matchRegistrations([
    yakap('1', { qualifier: 'JR' }),
    yakap('2', { qualifier: 'III' })
  ], personnel);
  assert.equal(result.matches[0].tier, 'T3');
  assert.equal(result.matches[0].status, 'Confirmed');
  assert.equal(result.matches[1].tier, 'T5');
  assert.equal(result.matches[1].status, 'Uncertain');
});

test('dormant T0 uses an optional mapped badge without trusting member PIN', () => {
  const result = matchRegistrations([
    yakap('1', { badge: 'A1', memberPin: 'repeated', lastName: 'Completely Different' })
  ], [alpha('1'), alpha('2')]);
  assert.equal(result.matches[0].tier, 'T0');
  assert.equal(result.matches[0].status, 'Uncertain');
  assert.equal(result.matches[0].alphaId, '1');
});

test('duplicate registrations keep one primary and prefer an enrolled row', () => {
  const result = matchRegistrations([
    yakap('1', { memberStd: 'No' }),
    yakap('2', { memberStd: 'Yes' })
  ], [alpha('1')]);
  const primary = result.matches.find(match => match.isPrimary);
  assert.equal(primary.yakapId, '2');
  assert.equal(result.matches.find(match => match.yakapId === '1').isPrimary, false);
  assert.match(result.matches.find(match => match.yakapId === '1').flags[0], /Duplicate registration/);
});

test('the import engine counts only confirmed primary personnel as enrolled', () => {
  const result = runImportEngine({
    alpha: [
      {
        id: 'a1', rank: 'PO1', lastName: 'Santos', firstName: 'Maria',
        middleName: 'Cruz', badge: '001'
      },
      {
        id: 'a2', rank: 'PO1', lastName: 'Reyes', firstName: 'Jose',
        middleName: 'Pio', badge: '002'
      }
    ],
    yakap: [
      {
        id: 'y1', lastName: 'Santos', firstName: 'Maria', middleName: 'Cruz',
        memberPin: '000123', member: 'YES', withFpe: 'No', facility: 'PNP Hospital'
      },
      {
        id: 'y2', lastName: 'Reyes', firstName: 'Jos', middleName: 'Pio',
        memberPin: '000456', member: 'Yes', withFpe: 'No', facility: 'Other Hospital'
      }
    ]
  });
  assert.equal(result.counts.confirmed, 1);
  assert.equal(result.counts.enrolled, 1);
  assert.equal(result.counts.uncertain, 1);
  assert.equal(result.yakap[0].memberStd, 'Yes');
  assert.equal(result.yakap[0].memberPin, '000123');
});

test('facility classification applies A, B, and C without classifying weak hits as B', () => {
  assert.equal(classifyFacility('Camp Quintin M. Merecido Hospital').class, 'A');
  assert.equal(classifyFacility('PNP General Hospital').class, 'A');
  assert.equal(classifyFacility('City Camp District Health Center').class, 'C');
  assert.equal(classifyFacility('Davao Doctors Hospital').class, 'B');
  assert.equal(classifyFacility('').class, 'C');
});

test('validation flags badge, identifier, standardization, and facility issues', () => {
  const issues = validateImport({
    alpha: [
      alpha('1', { badge: '123' }),
      alpha('2', { badge: '123' }),
      alpha('3', { badge: '', rank: 'NUP' }),
      alpha('4', { badge: '', rank: 'PO1' })
    ],
    yakap: [
      yakap('1', { memberPin: '01234567890', memberStd: 'VERIFY', withFpeStd: 'Yes', facility: '' }),
      yakap('2', { memberPin: '0012', memberStd: 'Yes', facility: '' })
    ]
  });
  assert.equal(issues.filter(issue => issue.type === 'duplicateBadge').length, 2);
  assert.equal(issues.some(issue => issue.type === 'blankBadge' && issue.alphaId === '4'), true);
  assert.equal(issues.some(issue => issue.type === 'blankBadge' && issue.alphaId === '3'), false);
  assert.equal(issues.filter(issue => issue.type === 'expectedBlankBadge' && issue.severity === 'Info').length, 1);
  assert.equal(issues.some(issue => issue.type === 'possiblePinLeadingZero'), true);
  assert.equal(issues.filter(issue => issue.type === 'memberVerification').length, 1);
  assert.equal(issues.filter(issue => issue.type === 'blankMemberFacility').length, 1);
});

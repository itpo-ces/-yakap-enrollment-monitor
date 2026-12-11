import { createReadOnlyViewModel } from './view-model.js';
import { formatPeriod } from '../app/dataset-utils.js';

const sheetNames = {
  summary: 'Enrollment Summary Report',
  matched: 'Matched PNP Personnel',
  notAlpha: 'Not Found in PNP Alpha List',
  notYakap: 'Not Found in YAKAP Registration',
  facilities: 'Facility Breakdown',
  validation: 'Data Validation',
  dependents: 'Dependents'
};

export function exportAvailable(model) {
  return Boolean(model.snapshot?.reconciliation.passed && !model.pendingChanges.length);
}

export function csvForRoute(route, model) {
  const rows = csvRows(route, model);
  const [header, ...body] = rows;
  return '\uFEFF' + [header, ...body].map(row => row.map(csvCell).join(',')).join('\r\n');
}

export async function downloadWorkbook(database, dataset, data) {
  const model = createReadOnlyViewModel(data);
  assertExportable(model);
  const workbook = buildWorkbook(dataset, model);
  const buffer = await workbook.xlsx.writeBuffer();
  download(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    `YAKAP_Enrollment_Report_${safeFilePart(dataset.unit)}_${dataset.periodDate}.xlsx`);
}

export function downloadCsv(route, model) {
  assertExportable(model);
  download(new Blob([csvForRoute(route, model)], { type: 'text/csv;charset=utf-8' }),
    `YAKAP_${route}_${new Date().toISOString().slice(0, 10)}.csv`);
}

export function buildWorkbook(dataset, model) {
  assertExportable(model);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'YAKAP Enrollment Monitor';
  workbook.created = new Date();
  workbook.calcProperties.fullCalcOnLoad = true;
  const sheets = {
    summary: workbook.addWorksheet(sheetNames.summary),
    matched: workbook.addWorksheet(sheetNames.matched),
    notAlpha: workbook.addWorksheet(sheetNames.notAlpha),
    notYakap: workbook.addWorksheet(sheetNames.notYakap),
    facilities: workbook.addWorksheet(sheetNames.facilities),
    validation: workbook.addWorksheet(sheetNames.validation),
    dependents: workbook.addWorksheet(sheetNames.dependents)
  };
  addSummary(sheets.summary, dataset, model);
  addTable(sheets.matched, matchedRows(model));
  addTable(sheets.notAlpha, csvRows('not-in-alpha', model), row => row[15] === 'Yes');
  addTable(sheets.notYakap, csvRows('not-in-yakap', model), row => row[10] === 'Possible match');
  addTable(sheets.facilities, csvRows('facilities', model));
  addTable(sheets.validation, csvRows('validation', model));
  addTable(sheets.dependents, csvRows('dependents', model));
  for (const sheet of Object.values(sheets).slice(1)) formatSheet(sheet);
  return workbook;
}

function addSummary(sheet, dataset, model) {
  const report = model.snapshot.figures;
  const rows = [
    ['YAKAP Enrollment Report', dataset.unit],
    ['Period', formatPeriod(dataset.periodDate).full],
    ['Last refreshed', model.snapshot.refreshedAt],
    [],
    ['Reference', 'Particulars', 'Value / Formula'],
    ['A', 'Office', dataset.unit],
    ['B', 'Total Strength', report.B],
    ['C', 'Enrolled at PRO', formula('Facility Classification', 'Class A', 'YAKAP Member', 'Yes')],
    ['D', 'Enrolled at Other Institutions/Hospitals', formula('Facility Classification', 'Class B', 'YAKAP Member', 'Yes')],
    ['E', 'Total Number Enrolled in YAKAP PhilHealth', { formula: 'C8+C9', result: report.E }],
    ['F', 'Percentage', { formula: 'IF(C7=0,0,C10/C7)', result: report.F / 100 }],
    ['G', 'Variance – Numerical', { formula: 'C7-C10', result: report.G }],
    ['H', 'Percentage of Variance', { formula: 'IF(C7=0,0,C12/C7)', result: report.H / 100 }]
  ];
  rows[7][2] = { ...rows[7][2], result: report.C };
  rows[8][2] = { ...rows[8][2], result: report.D };
  sheet.addRows(rows);
  sheet.getColumn(1).width = 14;
  sheet.getColumn(2).width = 48;
  sheet.getColumn(3).width = 24;
  sheet.getRow(1).font = { bold: true, size: 16 };
  sheet.getRow(5).font = { bold: true };
  sheet.views = [{ state: 'frozen', ySplit: 5 }];
  sheet.getCell('C11').numFmt = '0.00%';
  sheet.getCell('C13').numFmt = '0.00%';
}

function formula(classificationHeader, classification, memberHeader, member) {
  const header = matchedRows({ confirmed: [], facilities: [] })[0];
  const classColumn = columnLetter(header.indexOf(classificationHeader));
  const memberColumn = columnLetter(header.indexOf(memberHeader));
  const sheet = `'${sheetNames.matched}'`;
  return { formula: `COUNTIFS(${sheet}!$${classColumn}:$${classColumn},"${classification}",${sheet}!$${memberColumn}:$${memberColumn},"${member}")` };
}

function matchedRows(model) {
  return [
    ['No.', 'Rank', 'Last Name', 'First Name', 'Middle Name', 'Qualifier', 'Badge Number', 'PStatus', 'Sub Unit',
      'Member PIN', 'YAKAP Member', 'Facility Name', 'With FPE', 'Facility Classification', 'Match Basis',
      'Reviewed by', 'Reviewer Note', 'Alpha Row', 'YAKAP Row', 'Manual', 'Count'],
    ...model.confirmed.map((row, index) => {
      const facility = model.facilities.find(item => item.normalized === row.yakap.facilityNorm);
      return [index + 1, row.alpha.rank, row.alpha.lastName, row.alpha.firstName, row.alpha.middleName,
        row.alpha.nQual, row.alpha.badge, row.alpha.pstatus, row.alpha.subUnit, row.yakap.memberPin,
        row.yakap.memberStd, row.yakap.facility, row.yakap.fpeStd, `Class ${facility?.class || ''}`,
        `${row.basis === 'manual' ? 'Manual' : 'Auto'} · ${row.tier}`, row.reviewer || '', row.note || '',
        row.alpha.srcRow, row.yakap.srcRow, row.basis === 'manual' ? 'Yes' : 'No', 1];
    })
  ];
}

function csvRows(route, model) {
  if (route === 'summary') {
    const report = model.snapshot?.figures || {};
    return [['Reference', 'Particulars', 'Value'],
      ['A', 'Office', 'See dataset details'], ['B', 'Total Strength', report.B],
      ['C', 'Enrolled at PRO', report.C], ['D', 'Enrolled at Other Institutions/Hospitals', report.D],
      ['E', 'Total Enrolled', report.E], ['F', 'Percentage', report.F], ['G', 'Variance', report.G],
      ['H', 'Percentage of Variance', report.H]];
  }
  if (route === 'matched') return matchedRows(model);
  if (route === 'not-in-alpha') return [
    ['Last Name', 'First Name', 'Middle Name', 'Qualifier', 'Member PIN', 'Sex', 'Birthday', 'Barangay',
      'Municipality', 'Province', 'YAKAP Member', 'Facility Name', 'With FPE', 'Badge Number',
      'Verification Status', 'Possible Match', 'Possible Badge Number', 'Basis', 'YAKAP Row'],
    ...model.notInAlpha.map(row => [row.lastName, row.firstName, row.middleName, row.nQual, row.memberPin, row.sex,
      row.birthday, row.barangay, row.municipality, row.province, row.memberStd, row.facility, row.fpeStd,
      row.badge, row.possibleMatches.length ? 'Possible match' : row.rejectedMatches.length ? 'Rejected' : 'No candidate',
      row.possibleMatches.length ? 'Yes' : 'No', row.possibleBadge,
      row.possibleMatches.map(item => `${item.score}% · ${item.reason}`).join('; '), row.srcRow])
  ];
  if (route === 'not-in-yakap') return [
    ['No.', 'Rank', 'Last Name', 'First Name', 'Middle Name', 'Qualifier', 'Badge Number', 'PStatus',
      'Sub Unit', 'Remarks', 'Status', 'Alpha Row'],
    ...model.notInYakap.map((row, index) => [index + 1, row.rank, row.lastName, row.firstName, row.middleName,
      row.nQual, row.badge, row.pstatus, row.subUnit, row.possibleMatches.map(item =>
        item.registration ? `${item.registration.lastName}, ${item.registration.firstName}` : '').join('; '),
      row.possibleMatches.length ? 'Possible match' : 'No candidate', row.srcRow])
  ];
  if (route === 'facilities') return [
    ['Facility Name', 'Classification', 'Confirmed Enrolled', 'Basis', 'Override'],
    ...model.facilities.map(row => [row.name, row.class, row.count, row.basis, row.overridden ? 'Yes' : 'No'])
  ];
  if (route === 'dependents') return [
    ['No.', 'Dependent', 'Sex', 'Birthday', 'Relationship', 'Principal', 'Badge Number', 'Principal Sub Unit',
      'Member PIN', 'YAKAP Member', 'YAKAP Facility Name', 'With FPE', 'Reviewed by', 'Date added', 'YAKAP Row', 'Alpha Row'],
    ...model.dependents.map((row, index) => [index + 1, fullName(row.dependent), row.dependent.sex,
      row.dependent.birthday, row.relationship === 'other' ? `Other: ${row.relationshipOther}` : row.relationship,
      `${row.principal.rank || ''} ${fullName(row.principal)}`.trim(), row.principal.badge,
      row.principal.subUnit, row.dependent.memberPin, row.dependent.memberStd, row.dependent.facility,
      row.dependent.fpeStd, row.reviewer, row.createdAt, row.dependent.srcRow, row.principal.srcRow])
  ];
  return [
    ['Issue Type', 'Severity', 'Source', 'Source Row', 'Details', 'Status', 'Suggested Action'],
    ...model.issues.map(row => [row.type, row.severity, row.source, row.srcRow, row.details, row.status,
      'Review the source record and supporting information.'])
  ];
}

function addTable(sheet, rows, highlight = () => false) {
  sheet.addRows(rows);
  sheet.autoFilter = { from: 'A1', to: `${columnLetter(rows[0].length - 1)}${rows.length}` };
  sheet.getRow(1).font = { bold: true };
  rows.slice(1).forEach((row, index) => {
    if (highlight(row)) sheet.getRow(index + 2).fill = {
      type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF2A8' }
    };
    if (row[19] === 'Yes') sheet.getRow(index + 2).font = { bold: true };
  });
}

function formatSheet(sheet) {
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  sheet.columns.forEach(column => {
    column.width = 18;
  });
  const textHeaders = ['Badge Number', 'Member PIN', 'Possible Badge Number', 'Alpha Row', 'YAKAP Row'];
  sheet.getRow(1).eachCell((cell, column) => {
    if (textHeaders.includes(cell.value)) sheet.getColumn(column).numFmt = '@';
  });
}

function assertExportable(model) {
  if (!model.snapshot) throw new Error('Process and refresh the report before exporting.');
  if (!model.snapshot.reconciliation.passed) throw new Error('Export is blocked because reconciliation failed.');
  if (model.pendingChanges.length) throw new Error('Export is blocked while report changes are pending.');
}

function csvCell(value) {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function download(blob, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function columnLetter(index) {
  return String.fromCharCode(65 + index);
}

function fullName(record) {
  return [record.lastName, record.firstName, record.middleName, record.nQual || record.qualifier].filter(Boolean).join(' ');
}

function safeFilePart(value) {
  return String(value).replace(/[<>:"/\\|?*]+/g, '_');
}

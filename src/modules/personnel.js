import { emptyModule, mountVirtualTable, pageHeading } from './table-view.js';
import { escapeHtml } from './table-view.js';
import { classifyFacility } from '../engine/facility.js';
import { initResolutionActions } from './resolution.js';

export function matchedPage(dataset, model) {
  if (!model.confirmed.length) return pageHeading(dataset.periodDate, 'Matched PNP Personnel') +
    emptyModule('✓', 'No confirmed personnel', 'Process an import with matching Alpha and YAKAP records.');
  return `${pageHeading(dataset.periodDate, 'Matched PNP Personnel')}<section class="count-strip" aria-label="Matched counts">
    <span><strong>${model.counts.matched}</strong> Total matched</span><span><strong>${model.counts.enrolled}</strong> Enrolled</span>
    <span><strong>${model.counts.notEnrolled}</strong> Not enrolled</span></section>
    <section class="card table-card"><div id="matched-table"></div></section><dialog id="record-drawer" aria-label="Record details"></dialog>`;
}

export function notInAlphaPage(dataset, model) {
  if (!model.notInAlpha.length) return pageHeading(dataset.periodDate, 'Not Found in PNP Alpha List') +
    emptyModule('!', 'No unmatched registrations', 'Every YAKAP registration is currently matched or excluded as a duplicate.');
  const possible = model.notInAlpha.filter(row => row.possibleMatches.length).length;
  return `${pageHeading(dataset.periodDate, 'Not Found in PNP Alpha List',
    '<button class="button compact" data-action="bulk-match">Bulk review</button>')}<section class="count-strip">
    <span><strong>${model.notInAlpha.length}</strong> Unmatched registrations</span>
    <span><strong>${possible}</strong> Possible matches</span></section><section class="card table-card"><div id="not-alpha-table"></div></section>
    <dialog id="record-drawer" aria-label="Record details"></dialog>`;
}

export function notInYakapPage(dataset, model) {
  if (!model.notInYakap.length) return pageHeading(dataset.periodDate, 'Not Found in YAKAP Registration') +
    emptyModule('?', 'No Alpha personnel missing', 'Every Alpha record is represented by a confirmed match.');
  const possible = model.notInYakap.filter(row => row.possibleMatches.length).length;
  return `${pageHeading(dataset.periodDate, 'Not Found in YAKAP Registration')}<section class="count-strip">
    <span><strong>${model.notInYakap.length}</strong> Alpha personnel</span>
    <span><strong>${possible}</strong> Possible registrations</span></section><section class="card table-card"><div id="not-yakap-table"></div></section>
    <dialog id="record-drawer" aria-label="Record details"></dialog>`;
}

export function initPersonnel(route, model, context = {}) {
  if (route === 'matched') mountVirtualTable(document.querySelector('#matched-table'), {
    label: 'matched personnel', rows: model.confirmed.map((row, index) => matchedRow(row, index, model)),
    columns: matchedColumns, filters: ['rank', 'pstatus', 'subUnit', 'member', 'fpe', 'classification', 'flag', 'basis'],
    onSelect: showMatchedDetails, mobileColumns: 4
  });
  if (route === 'not-in-alpha') mountVirtualTable(document.querySelector('#not-alpha-table'), {
    label: 'unmatched registrations', rows: model.notInAlpha.map(registrationRow),
    columns: notInAlphaColumns, filters: ['status', 'province', 'municipality', 'member'], mobileColumns: 5,
    onSelect: showUnmatchedDetails
  });
  if (route === 'not-in-yakap') mountVirtualTable(document.querySelector('#not-yakap-table'), {
    label: 'Alpha personnel without registration', rows: model.notInYakap.map(alphaOnlyRow),
    columns: notInYakapColumns, filters: ['status', 'subUnit', 'pstatus', 'rank'], mobileColumns: 5,
    onSelect: showAlphaOnlyDetails
  });
  if (context.database) initResolutionActions(route, model, context);
}

const matchedColumns = [
  ['no', 'No.'], ['rank', 'Rank'], ['lastName', 'Last Name'], ['firstName', 'First Name'], ['middleName', 'Middle Name'],
  ['qualifier', 'Qualifier'], ['badge', 'Badge Number'], ['pstatus', 'PStatus'], ['subUnit', 'Sub Unit'],
  ['memberPin', 'Member PIN'], ['member', 'YAKAP Member'], ['facility', 'YAKAP Facility Name'], ['fpe', 'With FPE'],
  ['classification', 'Facility Classification'], ['flag', 'Validation Flag'], ['basis', 'Match Basis'],
  ['reviewedBy', 'Reviewed by'], ['alphaRow', 'Alpha Row'], ['yakapRow', 'YAKAP Row'], ['dependents', 'Dependents']
].map(([key, label], index) => ({ key, label, hidden: index > 12 }));

const notInAlphaColumns = [
  ['lastName', 'Last Name'], ['firstName', 'First Name'], ['middleName', 'Middle Name'], ['qualifier', 'Qualifier'],
  ['memberPin', 'Member PIN'], ['sex', 'Sex'], ['birthday', 'Birthday'], ['barangay', 'Barangay'], ['municipality', 'Municipality'],
  ['province', 'Province'], ['member', 'YAKAP Member'], ['facility', 'YAKAP Facility Name'], ['fpe', 'With FPE'], ['badge', 'Badge Number'],
  ['status', 'Verification Status'], ['possible', 'Possible Alpha List Match'], ['possibleBadge', 'Possible Match Badge No.'],
  ['basis', 'Basis for Flag'], ['yakapRow', 'YAKAP Row']
].map(([key, label], index) => ({ key, label, hidden: index > 13 && index < 18 }));

const notInYakapColumns = [
  ['no', 'No.'], ['rank', 'Rank'], ['lastName', 'Last Name'], ['firstName', 'First Name'], ['middleName', 'Middle Name'],
  ['qualifier', 'Qualifier'], ['badge', 'Badge Number'], ['pstatus', 'PStatus'], ['subUnit', 'Sub Unit'], ['remarks', 'Remarks'],
  ['alphaRow', 'Alpha Row'], ['status', 'Possible Registration']
].map(([key, label]) => ({ key, label }));

function matchedRow(match, index, model) {
  const flags = model.issues.filter(issue => issue.srcRow === match.yakap.srcRow || issue.srcRow === match.alpha.srcRow)
    .map(issue => issue.type.replaceAll('-', ' '));
  return {
    _tableId: `${match.alphaId}:${match.yakapId}`, no: index + 1,
    rank: match.alpha.rank, lastName: match.alpha.lastName, firstName: match.alpha.firstName,
    middleName: match.alpha.middleName, qualifier: match.alpha.nQual, badge: match.alpha.badge,
    pstatus: match.alpha.pstatus, subUnit: match.alpha.subUnit, memberPin: match.yakap.memberPin,
    member: match.yakap.memberStd, facility: match.yakap.facility, fpe: match.yakap.fpeStd,
    classification: `Class ${currentClassification(match.yakap, model.snapshot)}`,
    flag: flags.join(', '),
    basis: `${match.basis === 'manual' ? 'Manual' : 'Auto'} · ${match.tier}`,
    reviewedBy: match.reviewer || '',
    alphaRow: match.alpha.srcRow, yakapRow: match.yakap.srcRow, dependents: 0,
    original: match
  };
}

function registrationRow(record) {
  const candidate = record.possibleMatches.map(item => `${item.score}% · ${item.reason}`).join('; ');
  return { ...record, _tableId: record.id, possibleMatches: record.possibleMatches, qualifier: record.nQual,
    member: record.memberStd, fpe: record.fpeStd,
    status: record.possibleMatches.length ? 'Possible match' : record.rejectedMatches.length ? 'Rejected' : 'No candidate',
    possible: record.possibleMatches.length ? 'Yes' : 'No', basis: candidate, yakapRow: record.srcRow, original: record };
}

function alphaOnlyRow(record, index) {
  const possible = record.possibleMatches.map(item =>
    `${item.registration.lastName}, ${item.registration.firstName} (row ${item.registration.srcRow})`).join('; ');
  return { ...record, _tableId: record.id, no: index + 1, qualifier: record.nQual, remarks: possible,
    status: possible ? 'Possible match' : 'No candidate', alphaRow: record.srcRow, original: record };
}

function showMatchedDetails(row) {
  showDetails('Matched personnel', `<section class="detail-grid"><div><h3>PNP Alpha List</h3>
    ${recordFields(row.original.alpha)}</div><div><h3>YAKAP Registration</h3>${recordFields(row.original.yakap)}</div></section>
    <p class="muted">Match basis: ${escapeHtml(row.basis)}.</p>
    ${reviewDetails(row.original)}
    <div class="actions detail-actions"><button class="button ghost" data-action="change-facility"
      data-yakap-id="${escapeHtml(row.original.yakapId)}">Change classification</button>
      <button class="button danger" data-action="remove-match" data-yakap-id="${escapeHtml(row.original.yakapId)}"
      data-alpha-id="${escapeHtml(row.original.alphaId)}">Remove from matched</button></div>`);
}

function showUnmatchedDetails(row) {
  const candidates = row.possibleMatches.length
    ? `<p><strong>Possible match:</strong> ${escapeHtml(row.possibleBadge)} · ${escapeHtml(row.basis)}</p>`
    : '<p>No candidate was found.</p>';
  const candidatesMarkup = row.possibleMatches.length
    ? `<div class="actions detail-actions"><button class="button primary" data-action="add-match"
      data-yakap-id="${escapeHtml(row._tableId)}">Add to Matched</button><button class="button ghost"
      data-action="reject-match" data-yakap-id="${escapeHtml(row._tableId)}">Reject possible match</button></div>`
    : '';
  showDetails('YAKAP registration', `${recordFields(row.original)}${candidates}${candidatesMarkup}
    <div class="actions detail-actions"><button class="button secondary" data-action="link-alpha"
      data-yakap-id="${escapeHtml(row._tableId)}">Search Alpha List and link</button>
      <button class="button secondary" data-action="add-dependent" data-yakap-id="${escapeHtml(row._tableId)}">Add as Dependent</button></div>`);
}

function showAlphaOnlyDetails(row) {
  const yakapId = row.original.possibleMatches[0]?.yakapId || '';
  showDetails('Alpha personnel', `${recordFields(row.original)}<p><strong>${escapeHtml(row.status)}</strong> ${escapeHtml(row.remarks)}</p>
    <div class="actions detail-actions">${yakapId ? `<button class="button primary" data-action="add-match"
      data-yakap-id="${escapeHtml(yakapId)}" data-alpha-id="${escapeHtml(row._tableId)}">Add to Matched PNP Personnel</button>
      <button class="button ghost" data-action="reject-match" data-yakap-id="${escapeHtml(yakapId)}"
      data-alpha-id="${escapeHtml(row._tableId)}">Reject possible match</button>` : ''}
      <button class="button secondary" data-action="link-yakap" data-alpha-id="${escapeHtml(row._tableId)}">Link manually</button>
      <button class="button secondary" data-action="add-dependent-principal" data-alpha-id="${escapeHtml(row._tableId)}">Add dependent</button></div>`);
}

function showDetails(title, content) {
  const dialog = document.querySelector('#record-drawer');
  dialog.innerHTML = `<div class="drawer-heading"><h2>${escapeHtml(title)}</h2><button class="icon-button" data-close-drawer aria-label="Close">×</button></div>${content}`;
  dialog.showModal();
  dialog.querySelector('[data-close-drawer]').addEventListener('click', () => dialog.close());
}

function recordFields(record) {
  const keys = ['rank', 'lastName', 'firstName', 'middleName', 'badge', 'pstatus', 'subUnit', 'memberPin',
    'member', 'memberStd', 'facility', 'withFpe', 'fpeStd', 'province', 'municipality', 'srcRow'];
  return `<dl class="record-fields">${keys.filter(key => record[key] !== undefined && record[key] !== '')
    .map(key => `<div><dt>${escapeHtml(key)}</dt><dd>${escapeHtml(record[key])}</dd></div>`).join('')}</dl>`;
}

function reviewDetails(match) {
  if (match.basis !== 'manual') return '';
  return `<p class="review-meta"><strong>Manual verification</strong><br>Reviewed by ${escapeHtml(match.reviewer)}
    on ${escapeHtml(match.decidedAt ? new Date(match.decidedAt).toLocaleString() : '')}
    ${match.note ? `<br>Note: ${escapeHtml(match.note)}` : ''}</p>`;
}

function currentClassification(yakap, snapshot) {
  return snapshot?.figures.facilities.find(item => item.normalized === yakap.facilityNorm)?.class
    || classifyFacility(yakap.facility).class;
}

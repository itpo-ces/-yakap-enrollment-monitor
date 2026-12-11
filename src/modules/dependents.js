import { emptyModule, escapeHtml, mountVirtualTable, pageHeading } from './table-view.js';
import { initResolutionActions } from './resolution.js';

export function dependentsPage(dataset, model) {
  if (!model.dependents.length) return `${pageHeading(dataset.periodDate, 'Dependents',
    '<button class="button primary" data-action="add-dependent-any">Add dependent</button>')}
    ${emptyModule('◇', 'No dependents recorded', 'Link a YAKAP registration to a principal after manual verification.')}
    <dialog id="record-drawer" aria-label="Dependent details"></dialog>`;
  const enrolled = model.dependents.filter(item => item.dependent.memberStd === 'Yes').length;
  const principals = new Set(model.dependents.map(item => item.principalAlphaId)).size;
  return `${pageHeading(dataset.periodDate, 'Dependents',
    '<button class="button primary" data-action="add-dependent-any">Add dependent</button>')}
    <section class="count-strip"><span><strong>${model.dependents.length}</strong> Dependents</span>
    <span><strong>${enrolled}</strong> YAKAP Member = Yes</span><span><strong>${principals}</strong> Principals</span></section>
    <section class="card table-card"><div id="dependents-table"></div></section><dialog id="record-drawer" aria-label="Dependent details"></dialog>`;
}

export function initDependents(model, context) {
  if (!model.dependents.length) {
    initResolutionActions('dependents', model, context);
    return;
  }
  mountVirtualTable(document.querySelector('#dependents-table'), {
    label: 'dependents',
    rows: model.dependents.map((item, index) => ({
      ...item, _tableId: item.yakapId, no: index + 1,
      dependentName: fullName(item.dependent), sex: item.dependent.sex, birthday: item.dependent.birthday,
      relationshipLabel: item.relationship === 'other' ? `Other: ${item.relationshipOther}` : titleCase(item.relationship),
      principal: `${item.principal.rank || ''} ${fullName(item.principal)}`.trim(),
      badge: item.principal.badge || 'NUP (no badge)', subUnit: item.principal.subUnit,
      memberPin: item.dependent.memberPin, member: item.dependent.memberStd,
      facility: item.dependent.facility, fpe: item.dependent.fpeStd, reviewedBy: item.reviewer,
      dateAdded: item.createdAt, yakapRow: item.dependent.srcRow, alphaRow: item.principal.srcRow, original: item
    })),
    columns: [
      { key: 'no', label: 'No.' }, { key: 'dependentName', label: 'Dependent' }, { key: 'sex', label: 'Sex' },
      { key: 'birthday', label: 'Birthday' }, { key: 'relationshipLabel', label: 'Relationship' },
      { key: 'principal', label: 'Principal' }, { key: 'badge', label: 'Badge Number' },
      { key: 'subUnit', label: 'Principal Sub Unit' }, { key: 'memberPin', label: 'Member PIN' },
      { key: 'member', label: 'YAKAP Member' }, { key: 'facility', label: 'YAKAP Facility Name' },
      { key: 'fpe', label: 'With FPE' }, { key: 'reviewedBy', label: 'Reviewed by' },
      { key: 'dateAdded', label: 'Date added' }, { key: 'yakapRow', label: 'YAKAP Row' },
      { key: 'alphaRow', label: 'Alpha Row' }
    ], filters: ['relationshipLabel', 'member', 'subUnit', 'reviewedBy'], mobileColumns: 6,
    onSelect: row => showDependent(row)
  });
  initResolutionActions('dependents', model, context);
}

function showDependent(row) {
  const dialog = document.querySelector('#record-drawer');
  dialog.innerHTML = `<div class="drawer-heading"><h2>${escapeHtml(row.dependentName)}</h2>
    <button class="icon-button" data-close-drawer aria-label="Close">×</button></div>
    <p><strong>Principal:</strong> ${escapeHtml(row.principal)} · ${escapeHtml(row.badge)}</p>
    <p><strong>Relationship:</strong> ${escapeHtml(row.relationshipLabel)}</p>
    <p class="muted">Reviewed by ${escapeHtml(row.reviewedBy)}${row.original.note ? ` · ${escapeHtml(row.original.note)}` : ''}</p>
    <div class="actions detail-actions"><button class="button secondary" data-action="edit-dependent"
      data-yakap-id="${escapeHtml(row.yakapId)}">Edit / change principal</button>
    <button class="button danger" data-action="remove-dependent" data-yakap-id="${escapeHtml(row.yakapId)}"
      data-alpha-id="${escapeHtml(row.principalAlphaId)}">Remove dependent</button></div>`;
  dialog.showModal();
  dialog.querySelector('[data-close-drawer]').addEventListener('click', () => dialog.close());
}

function fullName(record) {
  return [record.lastName, record.firstName, record.middleName, record.qualifier]
    .filter(Boolean).join(' ');
}

function titleCase(value) {
  return String(value || '').replace(/^\w/, character => character.toUpperCase());
}

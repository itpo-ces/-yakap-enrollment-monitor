import { reviewerValid } from '../engine/report-state.js';
import { escapeHtml } from './table-view.js';

let sequence = 0;

export async function formDialog(title, fields, action) {
  const dialog = document.querySelector('#record-drawer');
  const id = `decision-${++sequence}`;
  dialog.innerHTML = `<form id="${id}" class="stack"><div class="drawer-heading"><h2>${escapeHtml(title)}</h2>
    <button class="icon-button" type="button" data-dialog-close aria-label="Close">×</button></div>${fields}
    <p class="form-error" data-dialog-error></p><div class="actions"><button class="button ghost" type="button"
      data-dialog-close>Cancel</button><button class="button primary">Confirm</button></div></form>`;
  if (!dialog.open) dialog.showModal();
  dialog.querySelectorAll('[data-dialog-close]').forEach(button =>
    button.addEventListener('click', () => dialog.close()));
  dialog.querySelector('form').addEventListener('submit', async event => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const reviewer = String(values.get('reviewer') || '').trim();
    if (values.has('reviewer') && !reviewerValid(reviewer)) {
      dialog.querySelector('[data-dialog-error]').textContent = 'Reviewer name must contain 2–60 characters.';
      return;
    }
    const submitter = event.currentTarget.querySelector('.primary');
    submitter.disabled = true;
    try {
      await action(values);
      dialog.close();
    } catch (error) {
      dialog.querySelector('[data-dialog-error]').textContent = error instanceof Error ? error.message : String(error);
      submitter.disabled = false;
    }
  });
  return dialog;
}

export function reviewFields(reviewer = '', note = '') {
  return `<label class="field"><span>Reviewer name (2–60 characters)</span><input name="reviewer" required minlength="2"
    maxlength="60" value="${escapeHtml(reviewer)}" autocomplete="name"></label>
    <label class="field"><span>Note (optional)</span><textarea name="note" maxlength="240">${escapeHtml(note)}</textarea></label>`;
}

export function recordSummary(title, record) {
  const fields = ['rank', 'lastName', 'firstName', 'middleName', 'badge', 'memberPin', 'memberStd',
    'facility', 'subUnit', 'pstatus', 'birthday'];
  return `<h3>${escapeHtml(title)}</h3><dl class="record-fields">${fields.filter(key => record?.[key] !== undefined
    && record[key] !== '').map(key => `<div><dt>${escapeHtml(key)}</dt><dd>${escapeHtml(record[key])}</dd></div>`).join('')}</dl>`;
}

export function fullName(item) {
  return [item.lastName, item.firstName, item.middleName, item.qualifier].filter(Boolean).join(' ');
}

export function alphaLabel(item) {
  return `${item.rank || ''} ${fullName(item)} · ${item.badge || 'NUP (no badge)'} · ${item.subUnit || 'No Sub Unit'}`.trim();
}

export function showToast(message, undo) {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `<span>${escapeHtml(message)}</span>${undo ? '<button class="button compact ghost">Undo</button>' : ''}`;
  document.body.append(toast);
  if (undo) toast.querySelector('button').addEventListener('click', async () => {
    toast.remove();
    try { await undo(); } catch (error) { showError(error); }
  });
  setTimeout(() => toast.remove(), 8000);
}

export function showError(error) {
  showToast(error instanceof Error ? error.message : String(error));
}

export function changed(datasetId) {
  window.dispatchEvent(new CustomEvent('report-changed', { detail: datasetId }));
}

export function titleCase(value) {
  return String(value || '').replace(/^\w/, character => character.toUpperCase());
}

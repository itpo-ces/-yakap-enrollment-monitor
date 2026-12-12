import { formatPeriod, normalizeDataset } from '../app/dataset-utils.js';
import { createDataset, getProcessedData, listDatasets, saveDataset, setAppSetting } from '../storage/database.js';
import {
  comparableSnapshot, copyDatasetConfiguration, datasetStorageSize, deleteDataset, duplicateDataset,
  getDatasetBundle
} from '../storage/workspace.js';
let activeDatabase;
let knownDatasets = [];
const figureLabels = {
  C: 'PRO enrolled',
  D: 'Other facilities enrolled',
  E: 'Total enrolled',
  F: 'Enrollment rate',
  G: 'Variance',
  H: 'Variance rate'
};
export async function initDatasets(database) {
  activeDatabase = database;
  knownDatasets = await listDatasets(database);
  bindDatasetActions();
  updateStorageSizes();
}
function today() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export async function openDatasetDialog(existing = null, mode = 'create') {
  const dialog = document.querySelector('#dataset-dialog');
  knownDatasets = await listDatasets(activeDatabase);
  const dataset = existing || {};
  dialog.innerHTML = `
    <form id="dataset-form" class="stack">
      <div><h2>${mode === 'edit' ? 'Edit dataset' : mode === 'duplicate' ? 'Duplicate dataset' : 'Create a dataset'}</h2>
      <p class="muted">Each dataset keeps its files, rules, and decisions separate.</p></div>
      <label class="field"><span>Unit name</span><input name="unit" required maxlength="80" value="${escapeHtml(dataset.unit || '')}"></label>
      <label class="field"><span>Period</span><input name="periodDate" type="date" required value="${escapeHtml(dataset.periodDate || today())}"></label>
      <label class="field"><span>Prescribed strength</span><input name="prescribedStrength" inputmode="numeric" pattern="[0-9]*" value="${escapeHtml(dataset.prescribedStrength || '')}"></label>
      ${mode === 'create' && knownDatasets.length ? `<label class="checkbox-field"><span><input name="copySettings" type="checkbox">
      Copy settings, facility rules, and overrides from</span></label><select name="copyFrom">${knownDatasets.map(item =>
        `<option value="${escapeHtml(item.datasetId)}">${escapeHtml(item.name)}</option>`).join('')}</select>` : ''}
      <p id="dataset-error" class="form-error" role="alert"></p>
      <div class="actions"><button type="button" class="button ghost" data-dialog-close>Cancel</button>
      <button type="submit" class="button primary">${mode === 'edit' ? 'Save changes' : mode === 'duplicate' ? 'Duplicate dataset' : 'Create dataset'}</button></div>
    </form>`;
  dialog.showModal();
  dialog.querySelector('[data-dialog-close]').addEventListener('click', () => dialog.close());
  dialog.querySelector('#dataset-form').addEventListener('submit', event =>
    submitDatasetForm(event, existing, mode));
  dialog.querySelector('[name="unit"]').focus();
}
async function submitDatasetForm(event, existing, mode) {
  event.preventDefault();
  const form = event.currentTarget;
  const error = form.querySelector('#dataset-error');
  const button = form.querySelector('[type="submit"]');
  error.textContent = '';
  button.disabled = true;
  try {
    const values = Object.fromEntries(new FormData(form));
    const candidate = normalizeDataset(values, mode === 'duplicate' ? undefined : existing?.datasetId, existing?.createdAt);
    const duplicatePeriod = knownDatasets.some(item =>
      item.datasetId !== existing?.datasetId && item.unit.toLowerCase() === candidate.unit.toLowerCase()
      && item.periodDate.slice(0, 7) === candidate.periodDate.slice(0, 7));
    if (duplicatePeriod && !confirm('A dataset already exists for this unit and month. Continue?')) return;
    let dataset;
    if (mode === 'edit') {
      dataset = { ...existing, ...candidate, createdAt: existing.createdAt, updatedAt: new Date().toISOString() };
      await saveDataset(activeDatabase, dataset);
    } else if (mode === 'duplicate') {
      dataset = await duplicateDataset(activeDatabase, existing, candidate, true);
    } else {
      dataset = await createDataset(activeDatabase, candidate);
      if (values.copySettings) await copyDatasetConfiguration(activeDatabase, values.copyFrom, dataset.datasetId);
    }
    await setAppSetting(activeDatabase, 'lastDatasetId', dataset.datasetId);
    window.dispatchEvent(new CustomEvent('dataset-changed', { detail: dataset.datasetId }));
    document.querySelector('#dataset-dialog').close();
  } catch (failure) {
    error.textContent = failure instanceof Error ? failure.message : 'The dataset could not be saved.';
  } finally {
    button.disabled = false;
  }
}

export function datasetPage(datasets) {
  if (!datasets.length) {
    return `<section class="empty-state"><div class="empty-icon">▦</div><h1>No datasets yet</h1>
      <p>Create a workspace for a unit and reporting period. All data stays in this browser.</p>
      <button class="button primary" data-new-dataset>Create dataset</button></section>`;
  }
  return `<div class="page-heading"><div><span class="eyebrow">Workspaces</span><h1>Datasets</h1></div>
    <div class="actions wrap"><button class="button secondary" id="compare-datasets">Compare</button>
    <button class="button primary" data-new-dataset>New dataset</button></div></div>
    <div class="dataset-grid">${datasets.map(datasetCard).join('')}</div>`;
}
function datasetCard(dataset) {
  const kpi = dataset.kpi || {};
  const enrollmentRate = kpi.enrolledPercent ?? formatPercent(kpi.F);
  return `<article class="card dataset-card" data-dataset-card="${escapeHtml(dataset.datasetId)}">
    <div class="card-heading"><div><h2>${escapeHtml(dataset.unit)}</h2>
    <p class="muted">${formatPeriod(dataset.periodDate).full}</p></div>
    <span class="status">${dataset.archived ? 'Archived' : kpi.status || 'Local'}</span></div>
    <dl class="dataset-kpis"><div><dt>PRO / Other</dt><dd>${kpi.C ?? '—'} / ${kpi.D ?? '—'}</dd></div>
    <div><dt>${figureLabels.E}</dt><dd>${kpi.E ?? kpi.records ?? '—'}</dd></div>
    <div><dt>${figureLabels.F}</dt><dd>${enrollmentRate}</dd></div>
    <div><dt>${figureLabels.G}</dt><dd>${kpi.G ?? '—'}</dd></div>
    <div><dt>${figureLabels.H}</dt><dd>${formatPercent(kpi.H)}</dd></div></dl>
    <p class="muted dataset-dates">Created ${formatStamp(dataset.createdAt)} · Updated ${formatStamp(dataset.updatedAt)}
      <span data-storage-size>Calculating size…</span></p>
    <div class="actions wrap"><button class="button primary" data-dataset-action="open">Open</button>
    <button class="button secondary" data-dataset-action="edit">Edit</button>
    <button class="button ghost" data-dataset-action="duplicate">Duplicate</button>
    <button class="button ghost" data-dataset-action="archive">${dataset.archived ? 'Unarchive' : 'Archive'}</button>
    <button class="button ghost" data-dataset-action="backup">Backup</button>
    <button class="button danger" data-dataset-action="delete">Delete</button></div></article>`;
}

function bindDatasetActions() {
  document.querySelectorAll('[data-dataset-card]').forEach(card => card.addEventListener('click', handleAction));
  document.querySelector('#compare-datasets')?.addEventListener('click', compareDatasets);
}

async function handleAction(event) {
  const button = event.target.closest('[data-dataset-action]');
  if (!button) return;
  const card = button.closest('[data-dataset-card]');
  const dataset = knownDatasets.find(item => item.datasetId === card.dataset.datasetCard);
  const action = button.dataset.datasetAction;
  if (action === 'open') {
    await setAppSetting(activeDatabase, 'lastDatasetId', dataset.datasetId);
    window.dispatchEvent(new CustomEvent('dataset-changed', { detail: dataset.datasetId }));
    location.hash = '#/summary';
  } else if (action === 'edit') openDatasetDialog(dataset, 'edit');
  else if (action === 'duplicate') openDatasetDialog(dataset, 'duplicate');
  else if (action === 'archive') {
    await saveDataset(activeDatabase, { ...dataset, archived: !dataset.archived, updatedAt: new Date().toISOString() });
    window.dispatchEvent(new CustomEvent('dataset-changed', { detail: dataset.datasetId }));
  } else if (action === 'backup') {
    downloadJson(await getDatasetBundle(activeDatabase, dataset), `${safeName(dataset.unit)}_${dataset.periodDate}_backup.json`);
  } else if (action === 'delete') confirmDelete(dataset);
}

async function compareDatasets() {
  const dialog = document.querySelector('#dataset-dialog');
  const activeUnits = [...new Set(knownDatasets.map(item => item.unit))];
  const options = knownDatasets.map(item => `<option value="${escapeHtml(item.datasetId)}">${escapeHtml(item.name)}</option>`).join('');
  dialog.innerHTML = `<form method="dialog" id="compare-form" class="stack"><h2>Compare datasets</h2>
    <p class="muted">Choose two periods for ${activeUnits.length === 1 ? escapeHtml(activeUnits[0]) : 'the same unit'}.</p>
    <label class="field"><span>First dataset</span><select name="left">${options}</select></label>
    <label class="field"><span>Second dataset</span><select name="right">${options}</select></label>
    <p id="compare-error" class="form-error"></p><div class="actions"><button class="button ghost" value="cancel">Close</button>
    <button class="button primary" value="compare">Compare</button></div></form>`;
  dialog.showModal();
  dialog.querySelector('form').addEventListener('submit', async event => {
    if (event.submitter?.value !== 'compare') return;
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const [left, right] = [values.get('left'), values.get('right')].map(id =>
      knownDatasets.find(item => item.datasetId === id));
    if (left.datasetId === right.datasetId || left.unit !== right.unit) {
      document.querySelector('#compare-error').textContent = 'Choose two different periods for the same unit.';
      return;
    }
    const [leftData, rightData] = await Promise.all([getProcessedData(activeDatabase, left.datasetId),
      getProcessedData(activeDatabase, right.datasetId)]);
    dialog.innerHTML = comparisonMarkup(comparableSnapshot(left, leftData), comparableSnapshot(right, rightData));
  });
}

function comparisonMarkup(left, right) {
  return `<div class="stack"><h2>${escapeHtml(left.unit)} comparison</h2>
    <div class="comparison-grid">${[left, right].map(item => `<section class="card"><h3>${escapeHtml(item.period)}</h3>
    <p>${escapeHtml(item.status)}${item.refreshedAt ? ` · ${formatStamp(item.refreshedAt)}` : ''}</p>
    <dl class="comparison-list">${['C', 'D', 'E', 'F', 'G', 'H'].map(key => `<div><dt>${figureLabels[key]}</dt><dd>
    ${formatFigure(key, item.figures[key])}</dd></div>`).join('')}</dl></section>`).join('')}</div>
    <section class="card"><h3>Change (second − first)</h3><dl class="comparison-list">${['C', 'D', 'E', 'F', 'G', 'H']
      .map(key => `<div><dt>${figureLabels[key]}</dt><dd>${delta(left.figures[key], right.figures[key], key)}</dd></div>`).join('')}</dl></section>
    <div class="actions"><form method="dialog"><button class="button primary">Close</button></form></div></div>`;
}

function confirmDelete(dataset) {
  const dialog = document.querySelector('#dataset-dialog');
  dialog.innerHTML = `<form id="delete-dataset" class="stack"><h2>Delete ${escapeHtml(dataset.name)}?</h2>
    <p>This permanently removes its imports, decisions, dependents, settings, and history.</p>
    <label class="field"><span>Type the unit name to confirm</span><input name="confirmation" required></label>
    <p id="dataset-error" class="form-error"></p><div class="actions">
    <button type="button" class="button ghost" data-close>Cancel</button><button class="button danger" type="submit">Delete dataset</button></div></form>`;
  dialog.showModal();
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.querySelector('form').addEventListener('submit', async event => {
    event.preventDefault();
    if (new FormData(event.currentTarget).get('confirmation') !== dataset.unit) {
      document.querySelector('#dataset-error').textContent = 'Enter the unit name exactly to continue.';
      return;
    }
    try {
      const nextId = await deleteDataset(activeDatabase, dataset.datasetId);
      dialog.close();
      window.dispatchEvent(new CustomEvent('dataset-changed', { detail: nextId }));
    } catch (failure) {
      document.querySelector('#dataset-error').textContent = failure instanceof Error ? failure.message : 'Delete failed.';
    }
  });
}

async function updateStorageSizes() {
  for (const dataset of knownDatasets) {
    const target = document.querySelector(`[data-dataset-card="${CSS.escape(dataset.datasetId)}"] [data-storage-size]`);
    if (target) target.textContent = `${formatBytes(await datasetStorageSize(activeDatabase, dataset))} stored`;
  }
}

function delta(left, right, key = '') {
  if (!Number.isFinite(Number(left)) || !Number.isFinite(Number(right))) return '—';
  const value = Math.round((Number(right) - Number(left)) * 100) / 100;
  const suffix = key === 'F' || key === 'H' ? ' pp' : '';
  return `${value > 0 ? '+' : ''}${value}${suffix}`;
}

function formatFigure(key, value) {
  return key === 'F' || key === 'H' ? formatPercent(value) : value ?? '—';
}

function formatPercent(value) {
  return value === undefined || value === null ? '—' : `${value}%`;
}

function formatStamp(value) {
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? 'Never' : date.toLocaleDateString();
}

function formatBytes(value) {
  return value < 1024 * 1024 ? `${Math.max(1, Math.round(value / 1024))} KB` : `${(value / 1024 / 1024).toFixed(1)} MB`;
}

function downloadJson(value, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function safeName(value) { return String(value).replace(/[<>:"/\\|?*]+/g, '_'); }
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;',
    '"': '&quot;', "'": '&#039;' })[character]);
}

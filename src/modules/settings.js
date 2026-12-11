import { formatPeriod } from '../app/dataset-utils.js';
import { applyTheme, currentTheme } from '../app/theme.js';
import { getAppSetting, hasDatasetImports, saveDataset, setAppSetting } from '../storage/database.js';
import {
  defaultDatasetSettings, deleteAllData, getDatasetBundle, getDatasetSettings, restoreDataset, saveDatasetSettings,
  saveFacilityRules
} from '../storage/workspace.js';
import { pageHeading } from './table-view.js';
import { refreshDataset } from '../storage/decisions.js';
import { queuePendingChange } from '../storage/workspace.js';

export async function settingsPage(dataset, context) {
  const settings = dataset ? await getDatasetSettings(context.database, dataset.datasetId) : defaultDatasetSettings;
  const [reviewerName, autoRefresh, estimate] = await Promise.all([
    getAppSetting(context.database, 'reviewerName'),
    getAppSetting(context.database, 'autoRefresh'),
    navigator.storage?.estimate?.() || { usage: 0, quota: 0 }
  ]);
  const rules = (context.data.facilityRules || []).map(rule =>
    `${rule.type}|${rule.pattern}|${rule.class}|${rule.enabled === false ? 'off' : 'on'}`).join('\n');
  if (!dataset) return globalSettingsMarkup(reviewerName, autoRefresh, estimate);
  return `${pageHeading(dataset.periodDate, 'Settings')}
    <form id="settings-form" class="stack">
      <section class="card stack"><div><h2>Active dataset</h2><p class="muted">${escapeHtml(dataset.unit)} · ${formatPeriod(dataset.periodDate).full}
        <a href="#/datasets">Manage datasets</a></p></div>
        <div class="settings-grid"><label class="field"><span>Unit name</span><input name="unit" required maxlength="80" value="${escapeHtml(dataset.unit)}"></label>
        <label class="field"><span>Period</span><input name="periodDate" type="date" required value="${escapeHtml(dataset.periodDate)}"></label>
        <label class="field"><span>Prescribed strength</span><input name="prescribedStrength" inputmode="numeric" pattern="[0-9]*" value="${escapeHtml(dataset.prescribedStrength)}"></label></div>
      </section>
      <section class="card stack"><div><h2>General</h2><p class="muted">These choices apply across datasets on this device.</p></div>
        <div class="settings-grid"><label class="field"><span>Default reviewer name</span><input name="reviewerName" maxlength="60" value="${escapeHtml(reviewerName || '')}"></label>
        <label class="field"><span>Theme</span><select name="theme">${themeOptions(currentTheme())}</select></label>
        <label class="checkbox-field"><span><input name="autoRefresh" type="checkbox"${autoRefresh !== false ? ' checked' : ''}> Refresh report automatically after each change</span></label></div>
      </section>
      <section class="card stack"><div><h2>Matching and validation</h2><p class="muted">Advanced, per-dataset rules for future processing.</p></div>
        <div class="settings-grid"><label class="field"><span>First name threshold</span><input name="firstNameThreshold" type="number" min="0" max="100" required value="${settings.thresholds.firstNameThreshold}"></label>
        <label class="field"><span>Whole name threshold</span><input name="wholeNameThreshold" type="number" min="0" max="100" required value="${settings.thresholds.wholeNameThreshold}"></label>
        <label class="field"><span>No-badge ranks (one per line)</span><textarea name="noBadgeRanks" rows="3">${escapeHtml(settings.noBadgeRanks.join('\n'))}</textarea></label>
        <label class="field"><span>Dependent relationships (one per line)</span><textarea name="relationships" rows="5">${escapeHtml(settings.relationships.join('\n'))}</textarea></label></div>
      </section>
      <section class="card stack"><div><h2>Facility classification rules</h2>
        <p class="muted">One rule per line: type|pattern|class|on or off. Types: exact, startsWith, contains; classes: A, B, C.</p></div>
        <label class="field"><span>Custom rules</span><textarea name="facilityRules" rows="6" spellcheck="false">${escapeHtml(rules)}</textarea></label>
      </section>
      <p id="settings-error" class="form-error" role="alert"></p>
      <div class="actions"><button class="button primary" type="submit">Save settings</button></div>
    </form>
    <section class="card stack settings-data"><div><h2>Data management</h2>
      <p class="muted">Browser storage: ${formatBytes(estimate.usage)} used${estimate.quota ? ` of ${formatBytes(estimate.quota)}` : ''}.
      All data stays in this browser. Nothing is uploaded.</p></div>
      <div class="actions wrap"><button class="button secondary" id="export-backup">Export backup (.json)</button>
      <label class="button secondary">Import backup<input id="import-backup" type="file" accept=".json" hidden></label>
      <button class="button danger" id="delete-all">Delete all data</button></div>
      <p class="muted">Version 1.0 · Offline-first · No analytics or remote data connections.</p>
      <p id="backup-error" class="form-error"></p>
    </section>
    <dialog id="danger-dialog"></dialog>`;
}

export function initSettings(database, dataset) {
  if (!dataset) {
    document.querySelector('#global-settings-form').addEventListener('submit', saveGlobalSettings(database));
    document.querySelector('#import-backup').addEventListener('change', event => importBackup(database, event.target.files[0]));
    document.querySelector('#delete-all').addEventListener('click', () => confirmDeleteAll(database));
    return;
  }
  document.querySelector('#settings-form').addEventListener('submit', async event => {
    event.preventDefault();
    const error = event.currentTarget.querySelector('#settings-error');
    const button = event.currentTarget.querySelector('[type="submit"]');
    error.textContent = '';
    button.disabled = true;
    try {
      const values = new FormData(event.currentTarget);
      const rules = parseRules(values.get('facilityRules'));
      const updated = { ...dataset, unit: String(values.get('unit')).trim(),
        periodDate: String(values.get('periodDate')), prescribedStrength: String(values.get('prescribedStrength') || ''),
        updatedAt: new Date().toISOString() };
      formatPeriod(updated.periodDate);
      if (!updated.unit) throw new Error('Unit name is required.');
      updated.name = `${updated.unit} · ${formatPeriod(updated.periodDate).short}`;
      const settings = {
        thresholds: {
          firstNameThreshold: Number(values.get('firstNameThreshold')),
          wholeNameThreshold: Number(values.get('wholeNameThreshold'))
        },
        noBadgeRanks: lines(values.get('noBadgeRanks')).map(item => item.toUpperCase()),
        relationships: lines(values.get('relationships'))
      };
      await Promise.all([
        saveDataset(database, updated),
        saveDatasetSettings(database, dataset.datasetId, settings),
        saveFacilityRules(database, dataset.datasetId, rules),
        setAppSetting(database, 'reviewerName', String(values.get('reviewerName') || '').trim()),
        setAppSetting(database, 'autoRefresh', values.has('autoRefresh'))
      ]);
      const selectedTheme = String(values.get('theme'));
      applyTheme(selectedTheme);
      document.querySelector('#theme-select').value = selectedTheme;
      if (values.has('autoRefresh') && await hasDatasetImports(database, dataset.datasetId)) {
        await refreshDataset(database, dataset.datasetId);
      }
      else if (await hasDatasetImports(database, dataset.datasetId)) {
        await queuePendingChange(database, dataset.datasetId, 'settings', dataset.datasetId,
          'Report settings changed; refresh required.');
      }
      window.dispatchEvent(new CustomEvent('dataset-changed', { detail: dataset.datasetId }));
    } catch (failure) {
      error.textContent = errorMessage(failure);
    } finally {
      button.disabled = false;
    }
  });
  document.querySelector('#export-backup').addEventListener('click', () => exportBackup(database, dataset));
  document.querySelector('#import-backup').addEventListener('change', event => importBackup(database, event.target.files[0]));
  document.querySelector('#delete-all').addEventListener('click', () => confirmDeleteAll(database));
}

function globalSettingsMarkup(reviewerName, autoRefresh, estimate) {
  return `<div class="page-heading"><div><span class="eyebrow">Local application</span><h1>Settings</h1></div></div>
    <form id="global-settings-form" class="card stack"><h2>General</h2>
    <div class="settings-grid"><label class="field"><span>Default reviewer name</span>
    <input name="reviewerName" maxlength="60" value="${escapeHtml(reviewerName || '')}"></label>
    <label class="field"><span>Theme</span><select name="theme">${themeOptions(currentTheme())}</select></label>
    <label class="checkbox-field"><span><input name="autoRefresh" type="checkbox"${autoRefresh !== false ? ' checked' : ''}>
    Refresh report automatically after each change</span></label></div>
    <p id="settings-error" class="form-error"></p><div class="actions"><button class="button primary">Save settings</button></div></form>
    <section class="card stack settings-data"><h2>Data management</h2>
    <p class="muted">Browser storage: ${formatBytes(estimate.usage)} used. Create a dataset, or restore a backup to continue.</p>
    <div class="actions wrap"><label class="button secondary">Import backup<input id="import-backup" type="file" accept=".json" hidden></label>
    <button class="button danger" id="delete-all">Delete all data</button></div>
    <p class="muted">All data stays in this browser. Nothing is uploaded.</p><p id="backup-error" class="form-error"></p></section>
    <dialog id="danger-dialog"></dialog>`;
}

function saveGlobalSettings(database) {
  return async event => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const error = document.querySelector('#settings-error');
    try {
      await Promise.all([
        setAppSetting(database, 'reviewerName', String(values.get('reviewerName') || '').trim()),
        setAppSetting(database, 'autoRefresh', values.has('autoRefresh'))
      ]);
      applyTheme(String(values.get('theme')));
      error.textContent = 'Settings saved.';
    } catch (failure) {
      error.textContent = errorMessage(failure);
    }
  };
}

export function parseRules(value) {
  return lines(value).map((line, index) => {
    const [type, pattern, className, state = 'on'] = line.split('|').map(item => item.trim());
    if (!['exact', 'startsWith', 'contains'].includes(type) || !pattern || !['A', 'B', 'C'].includes(className)
        || !['on', 'off'].includes(state)) {
      throw new Error(`Facility rule ${index + 1} must use type|pattern|class|on or off.`);
    }
    return { id: `rule-${index + 1}`, type, pattern, class: className, enabled: state === 'on' };
  });
}

async function exportBackup(database, dataset) {
  const bundle = await getDatasetBundle(database, dataset);
  downloadJson(bundle, `${safeName(dataset.unit)}_${dataset.periodDate}_backup.json`);
}

async function importBackup(database, file) {
  if (!file) return;
  const error = document.querySelector('#backup-error');
  try {
    const restored = await restoreDataset(database, JSON.parse(await file.text()));
    await setAppSetting(database, 'lastDatasetId', restored.datasetId);
    window.dispatchEvent(new CustomEvent('dataset-changed', { detail: restored.datasetId }));
    location.hash = '#/datasets';
  } catch (failure) {
    error.textContent = errorMessage(failure);
  }
}

function confirmDeleteAll(database) {
  const dialog = document.querySelector('#danger-dialog');
  dialog.innerHTML = `<form id="delete-all-form" class="stack"><h2>Delete all YAKAP data?</h2>
    <p>This removes every dataset, report, setting, decision, and backup from this browser. This cannot be undone.</p>
    <label class="field"><span>Type DELETE to confirm</span><input name="confirmation" autocomplete="off" required></label>
    <p id="delete-error" class="form-error"></p><div class="actions"><button type="button" class="button ghost" data-close>Cancel</button>
    <button class="button danger" type="submit">Delete all data</button></div></form>`;
  dialog.showModal();
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.querySelector('form').addEventListener('submit', async event => {
    event.preventDefault();
    if (new FormData(event.currentTarget).get('confirmation') !== 'DELETE') {
      document.querySelector('#delete-error').textContent = 'Type DELETE exactly to continue.';
      return;
    }
    await deleteAllData(database);
    location.hash = '#/datasets';
    location.reload();
  });
}

function themeOptions(selected) {
  return [['light', 'Light'], ['dark', 'Dark'], ['auto', 'Auto']].map(([value, label]) =>
    `<option value="${value}"${selected === value ? ' selected' : ''}>${label}</option>`).join('');
}

function lines(value) {
  return String(value || '').split(/\r?\n/).map(item => item.trim()).filter(Boolean);
}

function formatBytes(value) {
  return value ? `${(value / 1024 / 1024).toFixed(1)} MB` : '0 B';
}

function errorMessage(error) {
  return error instanceof Error ? error.message : 'The operation could not be completed.';
}

function downloadJson(value, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function safeName(value) {
  return String(value).replace(/[<>:"/\\|?*]+/g, '_');
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;',
    '"': '&quot;', "'": '&#039;' })[character]);
}

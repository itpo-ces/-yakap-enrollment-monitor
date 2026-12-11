import { fieldDefinitions, detectColumnMap, importHash, parseWorkbook, requiredFields, rowsFromMatrix } from '../import/parser.js';
import { normalizeAlphaRecord, normalizeYakapRecord } from '../engine/normalizer.js';
import { createProcessingWorker } from '../engine/processor.js';
import { hasDatasetImports, saveDataset, saveProcessedData } from '../storage/database.js';
import { getDatasetSettings } from '../storage/workspace.js';
import { getProcessedData } from '../storage/database.js';

let activeImportDatabase;
let activeImportDataset;
let workerState;
const selected = { alpha: null, yakap: null };

export function importPage(importDataset) {
  const strength = importDataset.prescribedStrength || '10206';
  return `<div class="page-heading"><div><span class="eyebrow">Local processing</span>
    <h1>Import</h1></div><span class="status">Privacy protected</span></div>
    <section class="card import-card"><div class="card-heading"><div><h2>Run details</h2>
      <p class="muted">These values define the active report.</p></div></div>
      <div class="form-grid"><label class="field"><span>Unit name</span><input id="import-unit" value="${escapeImportHtml(importDataset.unit)}" maxlength="80"></label>
      <label class="field"><span>Period</span><input id="import-period" type="date" value="${escapeImportHtml(importDataset.periodDate)}"></label>
      <label class="field"><span>Prescribed total strength</span><input id="import-strength" inputmode="numeric" pattern="[0-9]*" value="${escapeImportHtml(strength)}"></label></div>
    </section>
    <section class="import-grid">${dropZone('alpha', 'PNP Alpha List')}${dropZone('yakap', 'YAKAP Registration List')}</section>
    <div class="process-panel card"><div><strong id="process-title">Select both files to continue</strong>
      <p class="muted" id="process-summary">Accepted: .xlsx, .xls, and .csv. Only the first sheet is parsed.</p></div>
      <progress id="process-progress" max="100" value="0" hidden></progress>
      <div class="actions"><button class="button ghost" id="cancel-process" hidden>Cancel</button>
      <button class="button primary" id="process-files" disabled>Process</button></div></div>
    <dialog id="mapping-dialog" aria-label="Import mapping"></dialog>`;
}

function dropZone(kind, title) {
  return `<article class="card drop-card" data-kind="${kind}"><div class="drop-copy"><span class="upload-icon" aria-hidden="true">↑</span>
    <div><h2>${title}</h2><p class="muted">Drop a file here or choose from your device.</p></div></div>
    <input class="file-input" id="${kind}-file" type="file" accept=".xlsx,.xls,.csv" data-file-kind="${kind}">
    <label class="button secondary" for="${kind}-file">Choose file</label><div class="file-preview" id="${kind}-preview"></div></article>`;
}

export function initImport(activeDatabase, activeDataset) {
  activeImportDatabase = activeDatabase;
  activeImportDataset = activeDataset;
  selected.alpha = null;
  selected.yakap = null;
  document.querySelectorAll('[data-file-kind]').forEach(input =>
    input.addEventListener('change', event => chooseFile(event.target.dataset.fileKind, event.target.files[0])));
  document.querySelectorAll('.drop-card').forEach(card => {
    card.addEventListener('dragover', event => { event.preventDefault(); card.classList.add('dragging'); });
    card.addEventListener('dragleave', () => card.classList.remove('dragging'));
    card.addEventListener('drop', event => {
      event.preventDefault(); card.classList.remove('dragging');
      chooseFile(card.dataset.kind, event.dataTransfer.files[0]);
    });
  });
  document.querySelector('#process-files').addEventListener('click', processFiles);
  document.querySelector('#cancel-process').addEventListener('click', cancelProcessing);
}

async function chooseFile(kind, file) {
  if (!file) return;
  setFileBusy(kind, file.name);
  try {
    const parsed = await parseWorkbook(file);
    const detected = detectColumnMap(parsed.headers, kind);
    selected[kind] = {
      kind, file, hash: await importHash(file), parsed, map: detected.map,
      missing: detected.missing, importedAt: new Date().toISOString()
    };
    renderFilePreview(kind);
    updateProcessState();
    if (detected.missing.length) openMapping(kind);
  } catch (error) {
    selected[kind] = null;
    document.querySelector(`#${kind}-preview`).innerHTML = `<p class="form-error">${escapeImportHtml(errorMessage(error))}</p>`;
    updateProcessState();
  }
}

function renderFilePreview(kind) {
  const item = selected[kind];
  const rows = rowsFromMatrix(item.parsed.matrix, item.map);
  const mapped = Object.keys(item.map);
  const preview = rows.slice(0, 5);
  document.querySelector(`#${kind}-preview`).innerHTML = `<div class="file-meta">
    <strong>${escapeImportHtml(item.file.name)}</strong><span>${rows.length.toLocaleString()} rows · ${formatSize(item.file.size)}</span></div>
    <p class="mapping-summary">${item.missing.length ? `${item.missing.length} required fields need mapping`
      : `${mapped.length} columns detected`}</p>
    <button class="button compact ghost" data-map-kind="${kind}">Review mapping</button>
    ${previewTable(preview, mapped.slice(0, 4))}`;
  document.querySelector(`[data-map-kind="${kind}"]`).addEventListener('click', () => openMapping(kind));
}

function previewTable(rows, fields) {
  if (!rows.length || !fields.length) return '';
  return `<div class="table-scroll"><table><thead><tr>${fields.map(field => `<th>${escapeImportHtml(field)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(row => `<tr>${fields.map(field => `<td>${escapeImportHtml(row[field] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function openMapping(kind) {
  const item = selected[kind];
  const dialog = document.querySelector('#mapping-dialog');
  dialog.innerHTML = `<form method="dialog" id="mapping-form" class="stack"><div><h2>Map ${kind === 'alpha' ? 'PNP Alpha List' : 'YAKAP Registration List'}</h2>
    <p class="muted">Required fields must be mapped before processing.</p></div>
    <div class="mapping-grid">${Object.keys(fieldDefinitions[kind]).map(field =>
      mappingField(field, item, kind)).join('')}</div><p id="mapping-error" class="form-error"></p>
    <div class="actions"><button class="button ghost" value="cancel">Cancel</button><button class="button primary" value="save">Save mapping</button></div></form>`;
  dialog.showModal();
  dialog.querySelector('#mapping-form').addEventListener('submit', event => {
    if (event.submitter?.value !== 'save') return;
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const map = Object.fromEntries([...values].filter(([, value]) => value !== '').map(([key, value]) => [key, Number(value)]));
    const missing = requiredFields[kind].filter(field => map[field] === undefined);
    if (missing.length) {
      document.querySelector('#mapping-error').textContent = `Map all required fields: ${missing.join(', ')}.`;
      return;
    }
    item.map = map;
    item.missing = [];
    dialog.close();
    renderFilePreview(kind);
    updateProcessState();
  });
}

function mappingField(field, item, kind) {
  const required = requiredFields[kind].includes(field);
  return `<label class="field"><span>${escapeImportHtml(field)}${required ? ' *' : ''}</span>
    <select name="${field}"${required ? ' required' : ''}><option value="">Not mapped</option>
    ${item.parsed.headers.map((header, index) => `<option value="${index}"${item.map[field] === index ? ' selected' : ''}>${escapeImportHtml(header || `Column ${index + 1}`)}</option>`).join('')}</select></label>`;
}

async function processFiles() {
  if (!selected.alpha || !selected.yakap || selected.alpha.missing.length || selected.yakap.missing.length) return;
  const button = document.querySelector('#process-files');
  button.disabled = true;
  try {
    let replacement = 'replace';
    if (await hasDatasetImports(activeImportDatabase, activeImportDataset.datasetId)) {
      replacement = await confirmReplacement();
      if (replacement === 'cancel') return;
    }
    const updated = validatedDataset();
    await saveDataset(activeImportDatabase, updated);
    activeImportDataset = updated;
    const alpha = rowsFromMatrix(selected.alpha.parsed.matrix, selected.alpha.map)
      .map((row, index) => normalizeAlphaRecord({ ...row }, index + 2));
    const yakap = rowsFromMatrix(selected.yakap.parsed.matrix, selected.yakap.map)
      .map((row, index) => normalizeYakapRecord({ ...row }, index + 2));
    beginProgress();
    const [settings, stored] = await Promise.all([
      getDatasetSettings(activeImportDatabase, activeImportDataset.datasetId),
      getProcessedData(activeImportDatabase, activeImportDataset.datasetId)
    ]);
    const result = await runWorker({
      alpha, yakap, prescribedStrength: updated.prescribedStrength,
      thresholds: { ...settings.thresholds, yakapBadgeColumn: selected.yakap.map.badge !== undefined },
      rules: stored.facilityRules, noBadgeRanks: settings.noBadgeRanks
    });
    const importRecords = [selected.alpha, selected.yakap].map(item => ({
      kind: item.kind, fileName: item.file.name, size: item.file.size, hash: item.hash,
      rows: rowsFromMatrix(item.parsed.matrix, item.map).length, importedAt: item.importedAt, columnMap: item.map
    }));
    await saveProcessedData(activeImportDatabase, activeImportDataset.datasetId, importRecords, result,
      replacement === 'keep');
    activeImportDataset = {
      ...updated,
      kpi: {
        records: alpha.length + yakap.length, C: result.report.C, D: result.report.D,
        E: result.report.E, F: result.report.F, G: result.report.G, H: result.report.H,
        enrolledPercent: `${result.report.F.toFixed(2)}%`,
        status: result.reconciliation.passed ? 'Valid' : 'Check failed'
      }
    };
    await saveDataset(activeImportDatabase, activeImportDataset);
    await navigator.storage?.persist?.();
    finishProgress(result.report, result.reconciliation);
    showCompletionNotice(result.report);
    window.dispatchEvent(new CustomEvent('dataset-changed', {
      detail: { datasetId: activeImportDataset.datasetId, preserveContent: true }
    }));
  } catch (error) {
    finishError(error);
  } finally {
    workerState = undefined;
    button.disabled = false;
  }
}

function runWorker(payload) {
  const created = createProcessingWorker();
  workerState = created;
  return new Promise((resolve, reject) => {
    workerState.reject = reject;
    created.worker.onmessage = event => {
      if (event.data.type === 'progress') updateProgress(event.data.value, event.data.label);
      if (event.data.type === 'complete') { created.release(); resolve(event.data.result); }
      if (event.data.type === 'error') { created.release(); reject(new Error(event.data.message)); }
    };
    created.worker.onerror = event => { created.release(); reject(new Error(event.message)); };
    created.worker.postMessage(payload);
  });
}

function confirmReplacement() {
  const dialog = document.querySelector('#mapping-dialog');
  dialog.innerHTML = `<form method="dialog" class="stack"><div><h2>Replace this dataset's data?</h2>
    <p>This run will replace the current imports and processed results.</p></div>
    <div class="actions"><button class="button ghost" value="cancel">Cancel</button>
      <button class="button secondary" value="keep">Replace & keep decisions</button>
      <button class="button primary" value="replace">Replace</button></div></form>`;
  dialog.showModal();
  return new Promise(resolve => dialog.addEventListener('close', () =>
    resolve(dialog.returnValue || 'cancel'), { once: true }));
}

function validatedDataset() {
  const unit = document.querySelector('#import-unit').value.trim();
  const periodDate = document.querySelector('#import-period').value;
  const prescribedStrength = document.querySelector('#import-strength').value.trim();
  if (!unit || !periodDate || !/^\d+$/.test(prescribedStrength)) throw new Error('Enter a unit, period, and numeric prescribed strength.');
  return { ...activeImportDataset, unit, name: `${unit} · ${periodDate}`, periodDate, prescribedStrength, updatedAt: new Date().toISOString() };
}

function updateProcessState() {
  const ready = selected.alpha && selected.yakap && !selected.alpha.missing.length && !selected.yakap.missing.length;
  document.querySelector('#process-files').disabled = !ready;
  document.querySelector('#process-title').textContent = ready ? 'Ready to validate and match' : 'Select both files to continue';
  document.querySelector('#process-summary').textContent = ready
    ? 'Processing will run locally in a Web Worker. Review the preview and column mapping first.'
    : 'Accepted: .xlsx, .xls, and .csv. Only the first sheet is parsed.';
}

function beginProgress() {
  document.querySelector('#process-progress').hidden = false;
  document.querySelector('#cancel-process').hidden = false;
  document.querySelector('#process-title').textContent = 'Processing locally…';
  updateProgress(0, 'Preparing records');
}

function updateProgress(value, label) {
  document.querySelector('#process-progress').value = value;
  document.querySelector('#process-summary').textContent = label;
}

function finishProgress(report, reconciliation) {
  document.querySelector('#process-progress').value = 100;
  document.querySelector('#process-progress').hidden = true;
  document.querySelector('#cancel-process').hidden = true;
  document.querySelector('#process-title').textContent = reconciliation.passed ? 'Import complete · reconciliation passed' : 'Import complete · check failed';
  document.querySelector('#process-summary').textContent = `${report.confirmedCount.toLocaleString()} confirmed · ${report.notInAlphaCount.toLocaleString()} not found · ${report.E.toLocaleString()} enrolled`;
}

function cancelProcessing() {
  if (!workerState) return;
  workerState.worker.terminate();
  workerState.release();
  workerState.reject?.(new Error('Processing was cancelled.'));
}

function showCompletionNotice(report) {
  document.querySelector('#notices').insertAdjacentHTML('beforeend',
    `<div class="notice subtle"><strong>Import complete.</strong><span>${report.confirmedCount.toLocaleString()} confirmed personnel · ${report.E.toLocaleString()} enrolled.</span></div>`);
}

function finishError(error) {
  document.querySelector('#process-progress').hidden = true;
  document.querySelector('#cancel-process').hidden = true;
  document.querySelector('#process-title').textContent = 'Processing stopped';
  document.querySelector('#process-summary').textContent = errorMessage(error);
}

function setFileBusy(kind, name) {
  document.querySelector(`#${kind}-preview`).innerHTML = `<p class="muted">Reading ${escapeImportHtml(name)}…</p>`;
}

function formatSize(bytes) {
  return bytes < 1024 * 1024 ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function errorMessage(error) {
  return error instanceof Error ? error.message : 'The files could not be processed.';
}

function escapeImportHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
  })[character]);
}

let activeDatabase;

export function initDatasets(database) {
  activeDatabase = database;
}

function today() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${String(now.getDate()).padStart(2, '0')}`;
}

export function datasetFormMarkup(heading = 'Create a dataset') {
  return `
    <form id="dataset-form" class="stack">
      <div><h2>${heading}</h2><p class="muted">Each dataset keeps its files and decisions separate.</p></div>
      <label class="field"><span>Unit name</span><input name="unit" required maxlength="80" autocomplete="organization"></label>
      <label class="field"><span>Period</span><input name="periodDate" type="date" required value="${today()}"></label>
      <label class="field"><span>Prescribed strength</span><input name="prescribedStrength" inputmode="numeric" pattern="[0-9]*" placeholder="Optional"></label>
      <p id="dataset-error" class="form-error" role="alert"></p>
      <div class="actions">
        <button type="button" class="button ghost" data-dialog-close>Cancel</button>
        <button type="submit" class="button primary">Create dataset</button>
      </div>
    </form>`;
}

export function openDatasetDialog() {
  const dialog = document.querySelector('#dataset-dialog');
  dialog.innerHTML = datasetFormMarkup();
  dialog.showModal();
  dialog.querySelector('[data-dialog-close]').addEventListener('click', () => dialog.close());
  dialog.querySelector('#dataset-form').addEventListener('submit', submitDatasetForm);
  dialog.querySelector('[name="unit"]').focus();
}

async function submitDatasetForm(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const error = form.querySelector('#dataset-error');
  const button = form.querySelector('[type="submit"]');
  error.textContent = '';
  button.disabled = true;
  try {
    const values = Object.fromEntries(new FormData(form));
    const dataset = normalizeDataset(values);
    await createDataset(activeDatabase, dataset);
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
    <button class="button primary" data-new-dataset>New dataset</button></div>
    <div class="dataset-grid">${datasets.map(datasetCard).join('')}</div>`;
}

function datasetCard(dataset) {
  const period = formatPeriod(dataset.periodDate).full;
  return `<article class="card dataset-card"><div class="card-heading"><h2>${escapeHtml(dataset.unit)}</h2>
    <span class="status">${dataset.archived ? 'Archived' : 'Local'}</span></div>
    <p class="muted">${period}</p><dl><div><dt>Records</dt><dd>${dataset.kpi.records ?? '—'}</dd></div>
      <div><dt>Enrolled</dt><dd>${dataset.kpi.enrolledPercent ?? '—'}</dd></div></dl>
    <button class="button secondary" data-open-dataset="${escapeHtml(dataset.datasetId)}">Open dataset</button></article>`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
  })[character]);
}

import { createStorage } from '../storage/indexed-db';
import { routes, resolveRoute } from './router';
import { formatDatasetLabel, localDateString } from './dataset';
import { applyTheme, readTheme, watchSystemTheme } from './theme';
import { icon } from '../ui/icons';

const app = document.querySelector('#app');
const storage = createStorage();
let datasets = [];
let activeDatasetId = '';
let statusMessage = '';

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function activeDataset() {
  return datasets.find(dataset => dataset.datasetId === activeDatasetId);
}

function renderDatasetPage() {
  if (!datasets.length) {
    return '<section class="panel"><h2>No datasets yet</h2><p>Create a dataset to begin. Each dataset is stored separately on this device.</p><button class="primary-button" type="button" data-new-dataset>Create dataset</button></section>';
  }
  return `<section class="panel"><h2>Your datasets</h2><p>Datasets keep imported records and decisions isolated from one another.</p><div class="dataset-list">${datasets.map(dataset => `<article class="dataset-card"><div><strong>${escapeHTML(formatDatasetLabel(dataset))}</strong><p>As of ${escapeHTML(dataset.periodDate)} · ${dataset.archived ? 'Archived' : 'Active'}</p></div><button class="secondary-button" type="button" data-open-dataset="${escapeHTML(dataset.datasetId)}">${dataset.datasetId === activeDatasetId ? 'Open' : 'Switch to dataset'}</button></article>`).join('')}</div><button class="primary-button" type="button" data-new-dataset>New dataset</button></section>`;
}

function render() {
  const route = resolveRoute(location.hash);
  const dataset = activeDataset();
  const theme = readTheme();
  const content = route.path === '/datasets'
    ? renderDatasetPage()
    : `<section class="panel"><h2>${escapeHTML(route.label)}</h2><p>This module is ready for its implementation phase.</p>${dataset ? `<p>Current dataset: <strong>${escapeHTML(formatDatasetLabel(dataset))}</strong></p>` : '<p>Create a dataset to get started.</p>'}${route.path === '/import' && !dataset ? '<button class="primary-button" type="button" data-new-dataset>Create dataset</button>' : ''}</section>`;
  app.innerHTML = `<div class="app-shell">
    <header class="topbar"><div class="brand">YAKAP Enrollment Monitor</div>
      <label class="dataset-control">Dataset
        <select aria-label="Active dataset" data-dataset-switch ${datasets.length ? '' : 'disabled'}>
          ${datasets.map(item => `<option value="${escapeHTML(item.datasetId)}" ${item.datasetId === activeDatasetId ? 'selected' : ''}>${escapeHTML(formatDatasetLabel(item))}</option>`).join('')}
        </select>
        <button class="secondary-button" type="button" data-new-dataset>New</button>
      </label>
      <label class="theme-control">Theme <select aria-label="Theme" data-theme-select>
        <option value="light" ${theme === 'light' ? 'selected' : ''}>Light</option>
        <option value="dark" ${theme === 'dark' ? 'selected' : ''}>Dark</option>
        <option value="auto" ${theme === 'auto' ? 'selected' : ''}>Auto</option>
      </select></label>
    </header>
    <aside class="sidebar" aria-label="Main navigation"><nav class="nav-list">${routes.map(item => `<a class="nav-link" href="#${item.path}" ${route.path === item.path ? 'aria-current="page"' : ''}>${icon(item.icon)}<span>${escapeHTML(item.label)}</span></a>`).join('')}</nav></aside>
    <main id="main" tabindex="-1"><h1 class="page-heading">${escapeHTML(route.label)}</h1>${content}<p class="status" role="status" data-status>${escapeHTML(statusMessage)}</p></main>
    <dialog data-dialog aria-labelledby="dialog-title"><form class="form-grid" data-create-form>
      <h2 id="dialog-title">Create dataset</h2>
      <label>Unit name <input name="unit" required maxlength="80" autocomplete="organization"></label>
      <label>As-of date <input name="periodDate" type="date" value="${localDateString()}" required></label>
      <p data-form-error role="alert"></p>
      <div class="form-actions"><button class="secondary-button" type="button" data-close-dialog>Cancel</button><button class="primary-button" type="submit">Create</button></div>
    </form></dialog>
  </div>`;
  app.querySelector('[data-theme-select]').addEventListener('change', event => applyTheme(event.target.value));
  const switcher = app.querySelector('[data-dataset-switch]');
  switcher.addEventListener('change', async event => {
    try {
      activeDatasetId = event.target.value;
      await storage.setAppSetting('lastDatasetId', activeDatasetId);
      statusMessage = 'Dataset switched.';
      render();
    } catch (error) {
      statusMessage = `Could not switch dataset: ${error.message}`;
      render();
    }
  });
  app.querySelectorAll('[data-new-dataset]').forEach(button => button.addEventListener('click', () => app.querySelector('[data-dialog]').showModal()));
  app.querySelector('[data-close-dialog]').addEventListener('click', () => app.querySelector('[data-dialog]').close());
  app.querySelector('[data-create-form]').addEventListener('submit', createDataset);
  app.querySelectorAll('[data-open-dataset]').forEach(button => button.addEventListener('click', async () => {
    try {
      activeDatasetId = button.dataset.openDataset;
      await storage.setAppSetting('lastDatasetId', activeDatasetId);
      statusMessage = 'Dataset switched.';
      render();
    } catch (error) {
      statusMessage = `Could not switch dataset: ${error.message}`;
      render();
    }
  }));
}

async function createDataset(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const values = new FormData(form);
  const unit = String(values.get('unit')).trim();
  const periodDate = String(values.get('periodDate'));
  if (!unit || !/^\d{4}-\d{2}-\d{2}$/.test(periodDate)) {
    form.querySelector('[data-form-error]').textContent = 'Enter a unit name and a valid as-of date.';
    return;
  }
  const datasetId = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const now = new Date().toISOString();
  const dataset = {
    datasetId, unit, periodDate, name: formatDatasetLabel({ unit, periodDate }),
    prescribedStrength: '', createdAt: now, updatedAt: now, archived: false
  };
  try {
    await storage.saveDataset(dataset);
    datasets = await storage.listDatasets();
    activeDatasetId = datasetId;
    await storage.setAppSetting('lastDatasetId', datasetId);
    statusMessage = 'Dataset created and selected.';
    render();
  } catch (error) {
    statusMessage = `Could not create dataset: ${error.message}`;
    render();
  }
}

async function start() {
  try {
    datasets = await storage.listDatasets();
    const lastId = await storage.getAppSetting('lastDatasetId');
    activeDatasetId = datasets.some(dataset => dataset.datasetId === lastId)
      ? lastId
      : datasets[0]?.datasetId || '';
    if (activeDatasetId !== lastId && activeDatasetId) {
      await storage.setAppSetting('lastDatasetId', activeDatasetId);
    }
  } catch (error) {
    statusMessage = `Storage is unavailable: ${error.message}`;
  }
  if (document.documentElement.dataset.themeStorage === 'unavailable') {
    statusMessage = 'Theme preference cannot be saved in this browser context.';
  }
  render();
  window.addEventListener('hashchange', render);
  watchSystemTheme();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').catch(error => {
      statusMessage = `Offline support could not be enabled: ${error.message}`;
      render();
    });
  }
}

start();

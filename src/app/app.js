import { parseManualSection, parseRoute, routes } from './router.js';
import { applyTheme, currentTheme } from './theme.js';
import { formatPeriod, normalizeDataset } from './dataset-utils.js';
import { createDataset, getAppSetting, getDataset, getProcessedData, listDatasets, openDatabase, setAppSetting } from '../storage/database.js';
import { datasetPage, initDatasets, openDatasetDialog } from '../modules/datasets.js';
import { importPage, initImport } from '../modules/import.js';
import { facilitiesPage, initFacilities } from '../modules/facilities.js';
import { initPersonnel, matchedPage, notInAlphaPage, notInYakapPage } from '../modules/personnel.js';
import { dependentsPage, initDependents } from '../modules/dependents.js';
import { initSummary, summaryPage } from '../modules/summary.js';
import { initValidation, validationPage } from '../modules/validation.js';
import { createReadOnlyViewModel } from '../modules/view-model.js';
import { placeholderPage, shellMarkup } from './shell.js';
import { refreshDataset } from '../storage/decisions.js';
import { createReportState } from '../engine/report-state.js';
import { initExports } from '../modules/export-ui.js';
import { initSettings, settingsPage } from '../modules/settings.js';
import { registerUpdates } from './pwa-updates.js';
import { observeSelectSearch } from './select-search.js';
import { initManual, manualPage } from '../modules/manual.js';

let database;
let datasets = [];
let activeDatasetId;
let renderSequence = 0;

async function startApp() {
  try {
    database = await openDatabase();
    datasets = await listDatasets(database);
    initDatasets(database);
    document.querySelector('#app').innerHTML = shellMarkup();
    observeSelectSearch(document.querySelector('#app'));
    bindShell();
    activeDatasetId = await chooseActiveDataset();
    render();
    showNotices();
    registerUpdates(document.querySelector('#notices'));
  } catch (error) {
    document.querySelector('#app').innerHTML = `<main class="fatal"><h1>Storage could not be opened</h1>
      <p>${error instanceof Error ? error.message : 'Reload the page and try again.'}</p></main>`;
  }
}

async function chooseActiveDataset() {
  const saved = await getAppSetting(database, 'lastDatasetId');
  const found = datasets.find(dataset => dataset.datasetId === saved) || datasets[0];
  return found?.datasetId || '';
}

async function refreshDatasets(nextId, preserveContent = false) {
  datasets = await listDatasets(database);
  activeDatasetId = nextId || (datasets.some(item => item.datasetId === activeDatasetId)
    ? activeDatasetId
    : datasets[0]?.datasetId || '');
  await setAppSetting(database, 'lastDatasetId', activeDatasetId);
  if (!preserveContent) render();
}

function bindShell() {
  setSidebarCollapsed(localStorage.getItem('yem:sidebar-collapsed') === 'yes');
  window.addEventListener('resize', syncMenuButton);
  document.querySelector('#theme-select').value = applyTheme(currentTheme());
  document.querySelector('#theme-select').addEventListener('change', event => applyTheme(event.target.value));
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (currentTheme() === 'auto') applyTheme('auto');
  });
  document.querySelector('#menu-button').addEventListener('click', () => {
    if (matchMedia('(max-width: 639px)').matches) {
      setMenuOpen(!document.querySelector('#sidebar').classList.contains('open'));
    } else {
      const shell = document.querySelector('.app-shell');
      setSidebarCollapsed(!shell.classList.contains('sidebar-collapsed'));
    }
  });
  document.querySelector('#refresh-report').addEventListener('click', async () => {
    if (!activeDatasetId) return;
    const status = document.querySelector('.sync-status');
    status.innerHTML = '<span class="status-dot warning"></span>Updating…';
    try {
      if (!await confirmRefresh()) return;
      await refreshDataset(database, activeDatasetId);
      render();
    } catch (error) {
      status.innerHTML = `<span class="status-dot warning"></span>${error instanceof Error ? error.message : 'Refresh failed'}`;
    }
  });
  document.querySelector('#auto-refresh-toggle').addEventListener('click', toggleAutoRefresh);
  getAppSetting(database, 'autoRefresh').then(value => updateAutoRefresh(value !== false));
  document.querySelector('#dataset-switcher').addEventListener('change', async event => {
    if (!event.target.value) return;
    activeDatasetId = event.target.value;
    await setAppSetting(database, 'lastDatasetId', activeDatasetId);
    render();
  });
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-new-dataset]');
    if (button) openDatasetDialog();
    const openButton = event.target.closest('[data-open-dataset]');
    if (openButton) {
      activeDatasetId = openButton.dataset.openDataset;
      setAppSetting(database, 'lastDatasetId', activeDatasetId);
      location.hash = '#/import';
    }
    if (event.target.closest('[data-route]') && matchMedia('(max-width: 639px)').matches) setMenuOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && matchMedia('(max-width: 639px)').matches) setMenuOpen(false);
  });
  window.addEventListener('hashchange', () => render(true));
  window.addEventListener('popstate', () => render(true));
  window.addEventListener('dataset-changed', event => {
    const detail = typeof event.detail === 'object' ? event.detail : { datasetId: event.detail };
    refreshDatasets(detail.datasetId, Boolean(detail.preserveContent));
  });
  window.addEventListener('report-changed', () => render());
}

async function toggleAutoRefresh() {
  const enabled = document.querySelector('#auto-refresh-toggle').dataset.enabled !== 'true';
  await setAppSetting(database, 'autoRefresh', enabled);
  updateAutoRefresh(enabled);
  if (enabled && activeDatasetId) {
    const data = await getProcessedData(database, activeDatasetId);
    if (data.pendingChanges.length) await refreshDataset(database, activeDatasetId);
  }
  render();
}

function updateAutoRefresh(enabled) {
  const button = document.querySelector('#auto-refresh-toggle');
  button.dataset.enabled = String(enabled);
  button.textContent = `Auto-refresh: ${enabled ? 'On' : 'Off'}`;
}

async function confirmRefresh() {
  const [dataset, data] = await Promise.all([
    getDataset(database, activeDatasetId), getProcessedData(database, activeDatasetId)
  ]);
  if (!data.pendingChanges.length) return true;
  const preview = createReportState(data, dataset.prescribedStrength, data.facilityRules, 0);
  const current = data.snapshots.sort((left, right) => right.version - left.version)[0]?.figures;
  const dialog = document.querySelector('#refresh-dialog');
  dialog.innerHTML = `<form method="dialog" class="stack"><h2>Review pending changes</h2>
    <p>${data.pendingChanges.length} changes are ready to apply.</p>
    <p><strong>C:</strong> ${current?.C ?? '—'} → ${preview.report.C}; <strong>D:</strong>
    ${current?.D ?? '—'} → ${preview.report.D}; <strong>E:</strong> ${current?.E ?? '—'} → ${preview.report.E}</p>
    <ul>${data.pendingChanges.map(item => `<li>${item.type}: ${item.ref}</li>`).join('')}</ul>
    <div class="actions"><button class="button ghost" value="cancel">Cancel</button>
    <button class="button primary" value="apply">Apply & refresh</button></div></form>`;
  dialog.showModal();
  return new Promise(resolve => dialog.addEventListener('close', () => resolve(dialog.returnValue === 'apply'), { once: true }));
}

async function render(focusContent = false) {
  const sequence = ++renderSequence;
  const route = parseRoute(location.hash);
  const dataset = datasets.find(item => item.datasetId === activeDatasetId);
  const routeInfo = routes.find(([id]) => id === route);
  document.querySelector('#current-page-title').textContent = route === 'summary' ? 'Dashboard' : routeInfo?.[1] || 'Dashboard';
  document.querySelector('#current-page-unit').textContent = dataset
    ? `${dataset.unit} · ${formatPeriod(dataset.periodDate).short}` : 'Local workspace';
  document.querySelector('#topbar-page-icon').innerHTML =
    document.querySelector(`[data-route="${route}"] .nav-icon`)?.innerHTML || '';
  document.querySelectorAll('[data-route], .bottom-nav a').forEach(link => {
    const active = parseRoute(link.getAttribute('href')) === route;
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  const main = document.querySelector('#main-content');
  main.setAttribute('aria-busy', 'true');
  if (route === 'datasets') main.innerHTML = datasetPage(datasets);
  else if (route === 'import' && dataset) main.innerHTML = importPage(dataset);
  else if (route === 'manual') main.innerHTML = manualPage();
  else if (route === 'settings') {
    const data = dataset ? await getProcessedData(database, dataset.datasetId) : { facilityRules: [] };
    main.innerHTML = await settingsPage(dataset, { database, data });
    initSettings(database, dataset);
  }
  else if (!dataset) main.innerHTML = placeholderPage(route, dataset);
  else if (readOnlyRoute(route)) {
    main.innerHTML = '<section class="card loading-state">Loading the last refreshed snapshot…</section>';
    try {
      const data = await getProcessedData(database, dataset.datasetId);
      const model = createReadOnlyViewModel(data);
      if (sequence !== renderSequence) return;
      main.innerHTML = readOnlyMarkup(route, dataset, model);
      initReadOnly(route, model, dataset);
      initExports(database, route, dataset, model, data);
      updateModuleStatus(model);
    } catch (error) {
      if (sequence !== renderSequence) return;
      main.innerHTML = `<section class="card form-error"><h1>Report could not be loaded</h1>
        <p>${error instanceof Error ? error.message : 'Reload the page and try again.'}</p></section>`;
    }
  } else main.innerHTML = placeholderPage(route, dataset);
  main.removeAttribute('aria-busy');
  if (route === 'import' && dataset) initImport(database, dataset);
  if (route === 'datasets') initDatasets(database);
  if (route === 'manual') initManual(parseManualSection(location.hash));
  const switcher = document.querySelector('#dataset-switcher');
  switcher.innerHTML = datasets.length
    ? datasets.map(item => `<option value="${item.datasetId}" data-search="${escapeAttribute(`${item.unit} ${item.periodDate}`)}">${item.unit} · ${formatPeriod(item.periodDate).short}</option>`).join('')
    : '<option value="">No dataset selected</option>';
  switcher.value = activeDatasetId;
  if (!location.hash) location.replace('#/datasets');
  if (focusContent) {
    window.scrollTo({ top: 0, behavior: 'instant' });
    main.focus({ preventScroll: true });
  }
}

function setMenuOpen(open) {
  const sidebar = document.querySelector('#sidebar');
  sidebar.classList.toggle('open', open);
  syncMenuButton();
}

function setSidebarCollapsed(collapsed) {
  document.querySelector('.app-shell').classList.toggle('sidebar-collapsed', collapsed);
  localStorage.setItem('yem:sidebar-collapsed', collapsed ? 'yes' : 'no');
  syncMenuButton();
}

function syncMenuButton() {
  const button = document.querySelector('#menu-button');
  if (!button) return;
  const mobile = matchMedia('(max-width: 639px)').matches;
  const expanded = mobile
    ? document.querySelector('#sidebar').classList.contains('open')
    : !document.querySelector('.app-shell').classList.contains('sidebar-collapsed');
  button.setAttribute('aria-expanded', String(expanded));
  button.setAttribute('aria-label', mobile
    ? expanded ? 'Close navigation' : 'Open navigation'
    : expanded ? 'Collapse sidebar' : 'Expand sidebar');
}

function escapeAttribute(value) {
  return String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;',
    '"': '&quot;', "'": '&#039;' })[character]);
}

function readOnlyRoute(route) {
  return ['summary', 'matched', 'not-in-alpha', 'not-in-yakap', 'dependents', 'facilities', 'validation'].includes(route);
}

function readOnlyMarkup(route, dataset, model) {
  return {
    summary: summaryPage, matched: matchedPage, 'not-in-alpha': notInAlphaPage,
    'not-in-yakap': notInYakapPage, dependents: dependentsPage,
    facilities: facilitiesPage, validation: validationPage
  }[route](dataset, model);
}

function initReadOnly(route, model, dataset) {
  const context = { database, dataset };
  if (route === 'summary') initSummary();
  else if (['matched', 'not-in-alpha', 'not-in-yakap'].includes(route)) initPersonnel(route, model, context);
  else if (route === 'dependents') initDependents(model, context);
  else if (route === 'facilities') initFacilities(model, context);
  else if (route === 'validation') initValidation(model);
}

function updateModuleStatus(model) {
  const counts = {
    matched: model.counts.matched, 'not-in-alpha': model.notInAlpha.length,
    'not-in-yakap': model.notInYakap.length, dependents: model.dependents.length,
    validation: model.issues.filter(issue => issue.status === 'Open').length
  };
  Object.entries(counts).forEach(([route, count]) => {
    const badge = document.querySelector(`[data-route="${route}"] [data-count]`);
    if (badge) badge.textContent = count.toLocaleString();
  });
  const status = document.querySelector('.sync-status');
  if (status) status.innerHTML = model.pendingChanges.length
    ? `<span class="status-dot warning"></span>Report out of date · ${model.pendingChanges.length} pending`
    : model.snapshot?.reconciliation.passed
      ? '<span class="status-dot"></span>Valid · last snapshot'
      : '<span class="status-dot warning"></span>Check failed or no snapshot';
  if (model.pendingChanges.length) {
    document.querySelector('#main-content').insertAdjacentHTML('afterbegin',
      `<section class="pending-banner"><strong>Report out of date.</strong>
      <span>${model.pendingChanges.length} changes pending. Figures do not yet include them.</span>
      <button class="button compact" id="pending-refresh">Review & refresh</button></section>`);
    document.querySelector('#pending-refresh').addEventListener('click', () =>
      document.querySelector('#refresh-report').click());
  }
}

function showNotices() {
  const notices = document.querySelector('#notices');
  if (localStorage.getItem('yem:privacy-ack') !== 'yes') {
    notices.innerHTML += `<div class="notice" role="status"><strong>Handle personnel data with care.</strong>
      <span>Data stays only in this browser on this device. Use a trusted device and export a backup before clearing site data.</span>
      <button class="button compact" id="ack-privacy">I understand</button></div>`;
    document.querySelector('#ack-privacy').addEventListener('click', () => {
      localStorage.setItem('yem:privacy-ack', 'yes');
      notices.innerHTML = '';
    });
  }
  if (location.protocol === 'file:') {
    notices.insertAdjacentHTML('beforeend', `<div class="notice subtle"><strong>Offline file copy.</strong>
      <span>Storage is tied to this browser and file location. Use the hosted app for normal use and backups to move data.</span></div>`);
  }
}

startApp();

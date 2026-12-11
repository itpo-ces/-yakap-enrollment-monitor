import { parseRoute, routes } from './router.js';
import { applyTheme, currentTheme } from './theme.js';
import { formatPeriod, normalizeDataset } from './dataset-utils.js';
import { createDataset, getAppSetting, getDataset, listDatasets, openDatabase, setAppSetting } from '../storage/database.js';
import { datasetPage, initDatasets, openDatasetDialog } from '../modules/datasets.js';
import { importPage, initImport } from '../modules/import.js';
import { placeholderPage, shellMarkup } from './shell.js';

let database;
let datasets = [];
let activeDatasetId;

async function startApp() {
  try {
    database = await openDatabase();
    datasets = await listDatasets(database);
    initDatasets(database);
    document.querySelector('#app').innerHTML = shellMarkup();
    bindShell();
    activeDatasetId = await chooseActiveDataset();
    render();
    showNotices();
    registerServiceWorker();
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

async function refreshDatasets(nextId) {
  datasets = await listDatasets(database);
  activeDatasetId = nextId || (datasets.some(item => item.datasetId === activeDatasetId)
    ? activeDatasetId
    : datasets[0]?.datasetId || '');
  await setAppSetting(database, 'lastDatasetId', activeDatasetId);
  render();
}

function bindShell() {
  document.querySelector('#theme-select').value = applyTheme(currentTheme());
  document.querySelector('#theme-select').addEventListener('change', event => applyTheme(event.target.value));
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (currentTheme() === 'auto') applyTheme('auto');
  });
  document.querySelector('#menu-button').addEventListener('click', () => {
    document.querySelector('#sidebar').classList.toggle('open');
  });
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
    if (event.target.closest('[data-route]')) document.querySelector('#sidebar').classList.remove('open');
  });
  window.addEventListener('hashchange', render);
  window.addEventListener('dataset-changed', event => refreshDatasets(event.detail));
}

function render() {
  const route = parseRoute(location.hash);
  const dataset = datasets.find(item => item.datasetId === activeDatasetId);
  document.querySelectorAll('[data-route], .bottom-nav a').forEach(link => {
    link.classList.toggle('active', parseRoute(link.getAttribute('href')) === route);
  });
  document.querySelector('#main-content').innerHTML = route === 'datasets'
    ? datasetPage(datasets)
    : route === 'import' && dataset ? importPage(dataset) : placeholderPage(route, dataset);
  if (route === 'import' && dataset) initImport(database, dataset);
  const switcher = document.querySelector('#dataset-switcher');
  switcher.innerHTML = datasets.length
    ? datasets.map(item => `<option value="${item.datasetId}">${item.unit} · ${formatPeriod(item.periodDate).short}</option>`).join('')
    : '<option value="">No dataset selected</option>';
  switcher.value = activeDatasetId;
  if (!location.hash) location.replace('#/datasets');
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

function registerServiceWorker() {
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      document.querySelector('#notices').insertAdjacentHTML('beforeend',
        '<div class="notice subtle"><strong>Offline updates unavailable.</strong><span>The app still works, but this browser could not enable automatic updates.</span></div>');
    });
  }
}

startApp();

import { formatPeriod, normalizeDataset } from '../app/dataset-utils.js';
import { getAppSetting, getProcessedData, listDatasets, saveDataset, setAppSetting } from './database.js';

const stores = [
  'imports', 'alpha', 'yakap', 'matches', 'dependents', 'candidates', 'facilityRules',
  'facilityOverrides', 'snapshots', 'pendingChanges', 'issues', 'auditLog', 'settings'
];

export const defaultDatasetSettings = {
  thresholds: { firstNameThreshold: 85, wholeNameThreshold: 85 },
  noBadgeRanks: ['NUP'],
  relationships: ['Spouse', 'Child', 'Parent', 'Sibling', 'Other']
};

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function transactionResult(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error('Storage operation was cancelled.'));
  });
}

export async function getDatasetSettings(database, datasetId) {
  const records = await requestResult(database.transaction('settings').objectStore('settings').index('datasetId')
    .getAll(IDBKeyRange.only(datasetId)));
  const saved = Object.fromEntries(records.map(record => [record.key, record.value]));
  return {
    ...defaultDatasetSettings,
    ...saved,
    thresholds: { ...defaultDatasetSettings.thresholds, ...(saved.thresholds || {}) }
  };
}

export async function saveDatasetSettings(database, datasetId, settings) {
  const transaction = database.transaction('settings', 'readwrite');
  const complete = transactionResult(transaction);
  for (const [key, value] of Object.entries(settings)) {
    transaction.objectStore('settings').put({ datasetId, key, value });
  }
  await complete;
}

export async function saveFacilityRules(database, datasetId, rules) {
  const transaction = database.transaction('facilityRules', 'readwrite');
  const complete = transactionResult(transaction);
  const store = transaction.objectStore('facilityRules');
  const keys = await requestResult(store.index('datasetId').getAllKeys(IDBKeyRange.only(datasetId)));
  keys.forEach(key => store.delete(key));
  rules.forEach((rule, index) => store.put({ ...rule, id: rule.id || `rule-${index + 1}`, datasetId }));
  await complete;
}

export async function queuePendingChange(database, datasetId, type, ref, note) {
  const transaction = database.transaction('pendingChanges', 'readwrite');
  const complete = transactionResult(transaction);
  transaction.objectStore('pendingChanges').put({
    datasetId, id: `${Date.now()}-${Math.random().toString(16).slice(2)}`, type, ref,
    from: '', to: '', note, createdAt: new Date().toISOString()
  });
  await complete;
}

export async function getDatasetBundle(database, dataset) {
  const processed = await getProcessedData(database, dataset.datasetId);
  const settings = await getDatasetSettings(database, dataset.datasetId);
  const imports = await readStore(database, 'imports', dataset.datasetId);
  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    dataset,
    stores: { imports, ...processed, settings },
    privacy: 'YAKAP Enrollment Monitor local backup'
  };
}

export async function duplicateDataset(database, source, values, includeSettings = true) {
  const bundle = await getDatasetBundle(database, source);
  const dataset = normalizeDataset({
    ...values,
    unit: values.unit || source.unit,
    periodDate: values.periodDate || source.periodDate,
    prescribedStrength: values.prescribedStrength ?? source.prescribedStrength
  });
  dataset.name = `${dataset.unit} · ${formatPeriod(dataset.periodDate).short}`;
  await writeBundle(database, dataset, bundle.stores, includeSettings);
  return dataset;
}

export async function copyDatasetConfiguration(database, sourceId, targetId) {
  const transaction = database.transaction(['settings', 'facilityRules', 'facilityOverrides'], 'readwrite');
  const complete = transactionResult(transaction);
  for (const name of ['settings', 'facilityRules', 'facilityOverrides']) {
    const store = transaction.objectStore(name);
    const records = await requestResult(store.index('datasetId').getAll(IDBKeyRange.only(sourceId)));
    records.forEach(record => store.put({ ...record, datasetId: targetId }));
  }
  await complete;
}

export async function restoreDataset(database, backup) {
  validateBackup(backup);
  const existing = await listDatasets(database);
  const source = backup.dataset;
  const dataset = {
    ...source,
    datasetId: existing.some(item => item.datasetId === source.datasetId) ? crypto.randomUUID() : source.datasetId,
    archived: false,
    updatedAt: new Date().toISOString()
  };
  await writeBundle(database, dataset, backup.stores, true);
  return dataset;
}

export async function deleteDataset(database, datasetId) {
  const datasets = await listDatasets(database);
  if (datasets.length <= 1) throw new Error('The only dataset cannot be deleted. Create another dataset first.');
  const transaction = database.transaction(['datasets', ...stores], 'readwrite');
  const complete = transactionResult(transaction);
  transaction.objectStore('datasets').delete(datasetId);
  await Promise.all(stores.map(name => deleteDatasetRecords(transaction, name, datasetId)));
  await complete;
  const remaining = datasets.filter(item => item.datasetId !== datasetId);
  if (await getAppSetting(database, 'lastDatasetId') === datasetId) {
    await setAppSetting(database, 'lastDatasetId', remaining[0].datasetId);
  }
  return remaining[0].datasetId;
}

export async function deleteAllData(database) {
  const names = ['datasets', 'appSettings', ...stores];
  const transaction = database.transaction(names, 'readwrite');
  const complete = transactionResult(transaction);
  names.forEach(name => transaction.objectStore(name).clear());
  await complete;
  localStorage.removeItem('yem:privacy-ack');
}

export async function datasetStorageSize(database, dataset) {
  const bundle = await getDatasetBundle(database, dataset);
  return new Blob([JSON.stringify(bundle)]).size;
}

export function comparableSnapshot(dataset, data) {
  const snapshot = data.snapshots.slice().sort((left, right) => right.version - left.version)[0];
  return {
    datasetId: dataset.datasetId,
    unit: dataset.unit,
    period: formatPeriod(dataset.periodDate).full,
    refreshedAt: snapshot?.refreshedAt || '',
    status: !snapshot ? 'No data' : snapshot.reconciliation.passed ? 'Valid' : 'Check failed',
    figures: snapshot?.figures || {}
  };
}

async function readStore(database, name, datasetId) {
  return requestResult(database.transaction(name).objectStore(name).index('datasetId')
    .getAll(IDBKeyRange.only(datasetId)));
}

async function writeBundle(database, dataset, source, includeSettings) {
  const transaction = database.transaction(['datasets', ...stores], 'readwrite');
  const complete = transactionResult(transaction);
  transaction.objectStore('datasets').put(dataset);
  for (const name of stores) {
    if (name === 'facilityRules' && !includeSettings) continue;
    let records = source[name] || [];
    if (name === 'settings') continue;
    for (const record of records) transaction.objectStore(name).put({ ...record, datasetId: dataset.datasetId });
  }
  if (includeSettings) {
    const settings = source.settings || defaultDatasetSettings;
    const values = settings.thresholds
      ? settings
      : Object.fromEntries((settings || []).map(record => [record.key, record.value]));
    for (const [key, value] of Object.entries(values)) {
      transaction.objectStore('settings').put({ datasetId: dataset.datasetId, key, value });
    }
  }
  await complete;
}

function deleteDatasetRecords(transaction, storeName, datasetId) {
  return new Promise((resolve, reject) => {
    const store = transaction.objectStore(storeName);
    const request = store.index('datasetId').getAllKeys(IDBKeyRange.only(datasetId));
    request.onsuccess = () => {
      request.result.forEach(key => store.delete(key));
      resolve();
    };
    request.onerror = () => reject(request.error);
  });
}

function validateBackup(backup) {
  if (!backup || backup.schemaVersion !== 1 || !backup.dataset || !backup.stores) {
    throw new Error('This is not a supported YAKAP backup file.');
  }
  if (!backup.dataset.unit || !backup.dataset.periodDate) throw new Error('The backup dataset details are incomplete.');
  formatPeriod(backup.dataset.periodDate);
}

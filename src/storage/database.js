const databaseName = 'yem-db';
const databaseVersion = 1;
const datasetScopedStores = [
  ['imports', ['datasetId', 'id']],
  ['alpha', ['datasetId', 'id']],
  ['yakap', ['datasetId', 'id']],
  ['matches', ['datasetId', 'yakapId']],
  ['dependents', ['datasetId', 'yakapId']],
  ['candidates', ['datasetId', 'yakapId', 'alphaId']],
  ['facilityRules', ['datasetId', 'id']],
  ['facilityOverrides', ['datasetId', 'facilityNorm']],
  ['snapshots', ['datasetId', 'version']],
  ['pendingChanges', ['datasetId', 'id']],
  ['issues', ['datasetId', 'issueKey']],
  ['auditLog', ['datasetId', 'id']],
  ['settings', ['datasetId', 'key']]
];

function createStores(database) {
  database.createObjectStore('datasets', { keyPath: 'datasetId' });
  database.createObjectStore('appSettings', { keyPath: 'key' });
  for (const [name, keyPath] of datasetScopedStores) {
    const store = database.createObjectStore(name, { keyPath });
    store.createIndex('datasetId', 'datasetId', { unique: false });
  }
}

export function openDatabase() {
  if (!('indexedDB' in globalThis)) {
    return Promise.reject(new Error('IndexedDB is unavailable. Open the app in a supported browser with site storage enabled.'));
  }
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, databaseVersion);
    request.onupgradeneeded = () => createStores(request.result);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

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

export async function listDatasets(database) {
  const result = await requestResult(database.transaction('datasets').objectStore('datasets').getAll());
  return result.sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
}

export async function getDataset(database, datasetId) {
  return requestResult(database.transaction('datasets').objectStore('datasets').get(datasetId));
}

export async function saveDataset(database, dataset) {
  const transaction = database.transaction('datasets', 'readwrite');
  transaction.objectStore('datasets').put(dataset);
  await transactionResult(transaction);
}

export async function getAppSetting(database, key) {
  const record = await requestResult(database.transaction('appSettings').objectStore('appSettings').get(key));
  return record?.value;
}

export async function setAppSetting(database, key, value) {
  const transaction = database.transaction('appSettings', 'readwrite');
  transaction.objectStore('appSettings').put({ key, value });
  await transactionResult(transaction);
}

export async function createDataset(database, dataset) {
  const all = await listDatasets(database);
  await saveDataset(database, dataset);
  if (all.length === 0) await setAppSetting(database, 'lastDatasetId', dataset.datasetId);
  return dataset;
}

export async function hasDatasetImports(database, datasetId) {
  return Boolean(await requestResult(database.transaction('imports').objectStore('imports').index('datasetId').get(datasetId)));
}

export async function saveProcessedData(database, datasetId, importRecords, result) {
  const names = ['imports', 'alpha', 'yakap', 'matches', 'candidates', 'issues', 'snapshots', 'auditLog'];
  const transaction = database.transaction(names, 'readwrite');
  const completed = transactionResult(transaction);
  const indexRange = IDBKeyRange.only(datasetId);
  await Promise.all(names.map(name => new Promise((resolve, reject) => {
    const store = transaction.objectStore(name);
    const request = store.index('datasetId').getAllKeys(indexRange);
    request.onsuccess = () => {
      request.result.forEach(key => store.delete(key));
      resolve();
    };
    request.onerror = () => reject(request.error);
  })));
  const putMany = (storeName, records) => records.forEach(record => transaction.objectStore(storeName).put(record));
  putMany('imports', importRecords.map(record => ({ ...record, datasetId, id: `${record.kind}:${record.importedAt}` })));
  putMany('alpha', result.alpha.map(record => ({ ...record, datasetId })));
  putMany('yakap', result.yakap.map(record => ({ ...record, datasetId })));
  putMany('matches', [...result.matches.confirmed, ...result.matches.duplicates]
    .map(record => ({ ...record, datasetId })));
  putMany('candidates', [...result.matches.uncertain].flatMap(match =>
    match.candidateIds.map(alphaId => ({
      datasetId, yakapId: match.yakapId, alphaId, kind: 'personnel',
      reason: match.reason, score: match.score, status: 'open'
    }))));
  putMany('issues', result.issues.map(record => ({ ...record, datasetId })));
  const refreshedAt = new Date().toISOString();
  transaction.objectStore('snapshots').put({
    datasetId, version: 1, refreshedAt, figures: result.report, reconciliation: result.reconciliation,
    rulesHash: '', inputsHash: ''
  });
  transaction.objectStore('auditLog').put({
    datasetId, id: `${Date.now()}`, ts: refreshedAt, action: 'import',
    ids: importRecords.map(record => record.id || record.kind), reviewer: '', note: 'Processed imported files.'
  });
  await completed;
}

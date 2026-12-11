import { createReportState, stableAlphaKey, stableYakapKey } from '../engine/report-state.js';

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
  return result.sort((left, right) => right.periodDate.localeCompare(left.periodDate)
    || left.unit.localeCompare(right.unit));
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

export async function getProcessedData(database, datasetId) {
  const names = ['alpha', 'yakap', 'matches', 'candidates', 'issues', 'snapshots', 'dependents',
    'facilityRules', 'facilityOverrides', 'pendingChanges', 'auditLog'];
  const entries = await Promise.all(names.map(async name => {
    const records = await requestResult(database.transaction(name).objectStore(name).index('datasetId')
      .getAll(IDBKeyRange.only(datasetId)));
    return [name, records];
  }));
  return Object.fromEntries(entries);
}

export async function saveProcessedData(database, datasetId, importRecords, result, keepDecisions = false) {
  const previousData = await getProcessedData(database, datasetId);
  const previous = keepDecisions ? previousData : null;
  const carried = previous ? carryDecisions(previous, result) : null;
  const names = ['imports', 'alpha', 'yakap', 'matches', 'candidates', 'issues', 'snapshots',
    'auditLog', 'dependents', ...(!keepDecisions ? ['facilityOverrides', 'pendingChanges'] : [])];
  const storedMatches = [...result.matches.confirmed, ...result.matches.duplicates]
    .filter(match => !carried?.matches.some(item => item.yakapId === match.yakapId || item.alphaId === match.alphaId))
    .concat(carried?.matches || []);
  const storedCandidates = [...result.matches.uncertain].flatMap(match =>
    match.candidateIds.map(alphaId => ({
      yakapId: match.yakapId, alphaId, kind: 'personnel',
      reason: match.reason, score: match.score, status: 'open'
    }))).concat(carried?.candidates || []);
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
  putMany('matches', storedMatches.map(record => ({ ...record, datasetId })));
  putMany('candidates', storedCandidates.map(record => ({ ...record, datasetId })));
  putMany('issues', result.issues.map(record => ({ ...record, datasetId })));
  putMany('issues', (carried?.unresolved || []).map((item, index) => ({
    datasetId, issueKey: `decision-not-carried-${index}`, type: 'decision-not-carried', severity: 'Medium',
    source: item.type, details: { description: item.id }, status: 'Open', note: 'Review this decision after re-import.'
  })));
  putMany('dependents', carried?.dependents || []);
  const refreshedAt = new Date().toISOString();
  const state = createReportState({
    alpha: result.alpha, yakap: result.yakap,
    matches: storedMatches.map(record => ({ ...record, datasetId })),
    candidates: storedCandidates.map(record => ({ ...record, datasetId })),
    dependents: carried?.dependents || [], facilityOverrides: keepDecisions ? previous.facilityOverrides : [],
    facilityRules: previousData.facilityRules
  }, result.report.B, previousData.facilityRules, 0);
  transaction.objectStore('snapshots').put({
    datasetId, version: 1, refreshedAt, figures: state.report, reconciliation: state.reconciliation,
    rulesHash: '', inputsHash: ''
  });
  transaction.objectStore('auditLog').put({
    datasetId, id: `${Date.now()}`, ts: refreshedAt, action: 'import',
    ids: importRecords.map(record => record.id || record.kind), reviewer: '', note: 'Processed imported files.'
  });
  await completed;
}

function carryDecisions(previous, next) {
  const alphaByStable = new Map(next.alpha.map(record => [stableAlphaKey(record), record.id]));
  const yakapByStable = new Map(next.yakap.map(record => [stableYakapKey(record), record.id]));
  const oldAlpha = new Map(previous.alpha.map(record => [record.id, record]));
  const oldYakap = new Map(previous.yakap.map(record => [record.id, record]));
  const unresolved = [];
  const matches = previous.matches.filter(match => match.basis === 'manual').flatMap(match => {
    const alphaId = alphaByStable.get(stableAlphaKey(oldAlpha.get(match.alphaId)));
    const yakapId = yakapByStable.get(stableYakapKey(oldYakap.get(match.yakapId)));
    if (!alphaId || !yakapId) {
      unresolved.push({ type: 'Manual match', id: `${match.alphaId}:${match.yakapId}` });
      return [];
    }
    return [{ ...match, alphaId, yakapId }];
  });
  const dependents = previous.dependents.flatMap(item => {
    const principalAlphaId = alphaByStable.get(stableAlphaKey(oldAlpha.get(item.principalAlphaId)));
    const yakapId = yakapByStable.get(stableYakapKey(oldYakap.get(item.yakapId)));
    if (!principalAlphaId || !yakapId) {
      unresolved.push({ type: 'Dependent link', id: item.yakapId });
      return [];
    }
    return [{ ...item, principalAlphaId, yakapId }];
  });
  const candidates = previous.candidates.filter(item => item.status === 'rejected').flatMap(item => {
    const alphaId = alphaByStable.get(stableAlphaKey(oldAlpha.get(item.alphaId)));
    const yakapId = yakapByStable.get(stableYakapKey(oldYakap.get(item.yakapId)));
    if (!alphaId || !yakapId) {
      unresolved.push({ type: 'Rejection', id: `${item.yakapId}:${item.alphaId}` });
      return [];
    }
    return [{ ...item, alphaId, yakapId }];
  });
  return { matches, dependents, candidates, unresolved };
}

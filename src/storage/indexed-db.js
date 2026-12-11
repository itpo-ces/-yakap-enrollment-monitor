const DATABASE = 'yem-db';
const VERSION = 1;
const STORE_KEYS = {
  datasets: 'datasetId',
  appSettings: 'key',
  imports: 'id',
  alpha: 'id',
  yakap: 'id',
  matches: 'yakapId',
  dependents: 'yakapId',
  candidates: ['yakapId', 'alphaId'],
  facilityRules: 'id',
  facilityOverrides: 'facilityNorm',
  snapshots: 'version',
  pendingChanges: 'id',
  issues: 'issueKey',
  auditLog: 'id',
  settings: 'key'
};

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('IndexedDB request failed'));
  });
}

function transactionDone(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = resolve;
    transaction.onabort = () => reject(transaction.error || new Error('IndexedDB transaction aborted'));
    transaction.onerror = () => reject(transaction.error || new Error('IndexedDB transaction failed'));
  });
}

export function openDatabase() {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB is unavailable in this browser context.'));
  }
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const [name, field] of Object.entries(STORE_KEYS)) {
        if (db.objectStoreNames.contains(name)) continue;
        const datasetScoped = name !== 'appSettings';
        const keyPath = name === 'datasets'
          ? 'datasetId'
          : name === 'appSettings'
            ? 'key'
            : ['datasetId', ...(Array.isArray(field) ? field : [field])];
        const store = db.createObjectStore(name, { keyPath });
        if (datasetScoped) store.createIndex('datasetId', 'datasetId', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open the YAKAP database.'));
    request.onblocked = () => reject(new Error('Database upgrade is blocked by another open app tab.'));
  });
}

export function createStorage() {
  let database;
  const db = () => database || (database = openDatabase());

  return {
    async listDatasets() {
      const instance = await db();
      const rows = await requestResult(instance.transaction('datasets').objectStore('datasets').getAll());
      return rows.sort((a, b) => b.periodDate.localeCompare(a.periodDate));
    },
    async saveDataset(dataset) {
      const instance = await db();
      const transaction = instance.transaction('datasets', 'readwrite');
      const done = transactionDone(transaction);
      transaction.objectStore('datasets').put(dataset);
      await done;
    },
    async deleteDataset(datasetId) {
      const instance = await db();
      const stores = [...instance.objectStoreNames].filter(name => name !== 'appSettings');
      const transaction = instance.transaction(stores, 'readwrite');
      const done = transactionDone(transaction);
      transaction.objectStore('datasets').delete(datasetId);
      for (const name of stores) {
        if (name === 'datasets') continue;
        const store = transaction.objectStore(name);
        const keys = await requestResult(store.index('datasetId').getAllKeys(datasetId));
        for (const key of keys) store.delete(key);
      }
      await done;
    },
    async getAppSetting(key) {
      const instance = await db();
      const row = await requestResult(instance.transaction('appSettings').objectStore('appSettings').get(key));
      return row?.value;
    },
    async setAppSetting(key, value) {
      const instance = await db();
      const transaction = instance.transaction('appSettings', 'readwrite');
      const done = transactionDone(transaction);
      transaction.objectStore('appSettings').put({ key, value });
      await done;
    },
    async listDatasetRows(storeName, datasetId) {
      if (!STORE_KEYS[storeName] || ['datasets', 'appSettings'].includes(storeName)) {
        throw new Error(`Store is not a dataset record store: ${storeName}`);
      }
      const instance = await db();
      const store = instance.transaction(storeName).objectStore(storeName);
      return requestResult(store.index('datasetId').getAll(datasetId));
    },
    async putDatasetRow(storeName, datasetId, record) {
      if (!STORE_KEYS[storeName] || ['datasets', 'appSettings'].includes(storeName)) {
        throw new Error(`Store is not a dataset record store: ${storeName}`);
      }
      if (!record || typeof record !== 'object' || Array.isArray(record)) {
        throw new TypeError('Dataset records must be objects.');
      }
      const instance = await db();
      const transaction = instance.transaction(storeName, 'readwrite');
      const done = transactionDone(transaction);
      transaction.objectStore(storeName).put({ ...record, datasetId });
      await done;
    }
  };
}

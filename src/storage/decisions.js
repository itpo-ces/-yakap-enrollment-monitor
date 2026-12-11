import { createReportState, reviewerValid } from '../engine/report-state.js';
import { getAppSetting, getDataset, getProcessedData, saveDataset, setAppSetting } from './database.js';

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

function reviewerOrThrow(reviewer) {
  const value = String(reviewer || '').trim();
  if (!reviewerValid(value)) throw new Error('Reviewer name must contain 2–60 characters.');
  return value;
}

export async function addManualMatch(database, datasetId, input) {
  const data = await getProcessedData(database, datasetId);
  const reviewer = reviewerOrThrow(input.reviewer);
  const conflict = data.matches.find(match => match.isPrimary
    && match.alphaId === input.alphaId && match.yakapId !== input.yakapId);
  if (conflict) throw new Error('This Alpha record is already matched to another registration. Record a duplicate instead.');
  const now = new Date().toISOString();
  const transaction = database.transaction(['matches', 'dependents', 'candidates', 'auditLog'], 'readwrite');
  const complete = transactionResult(transaction);
  transaction.objectStore('dependents').delete([datasetId, input.yakapId]);
  transaction.objectStore('matches').put({
    datasetId, yakapId: input.yakapId, alphaId: input.alphaId, basis: 'manual', tier: 'Manual',
    reason: 'Manual – verified', score: 100, isPrimary: true, flags: [], note: input.note || '',
    reviewer, decidedAt: now
  });
  transaction.objectStore('candidates').put({
    datasetId, yakapId: input.yakapId, alphaId: input.alphaId, kind: 'personnel',
    reason: 'Manual – verified', score: 100, status: 'accepted'
  });
  audit(transaction, datasetId, 'manual-add', [input.yakapId, input.alphaId], reviewer, input.note);
  await complete;
  await setAppSetting(database, 'reviewerName', reviewer);
  return finishDecision(database, datasetId, 'manual-match', input.yakapId, '', 'matched', input.note);
}

export async function rejectCandidate(database, datasetId, input) {
  const reviewer = reviewerOrThrow(input.reviewer);
  const transaction = database.transaction(['candidates', 'auditLog'], 'readwrite');
  const complete = transactionResult(transaction);
  const store = transaction.objectStore('candidates');
  const candidates = await requestResult(store.index('datasetId').getAll(IDBKeyRange.only(datasetId)));
  candidates.filter(item => item.yakapId === input.yakapId && (!input.alphaId || item.alphaId === input.alphaId))
    .forEach(item => store.put({ ...item, status: 'rejected' }));
  audit(transaction, datasetId, 'reject', [input.yakapId, input.alphaId].filter(Boolean), reviewer, input.note);
  await complete;
  await setAppSetting(database, 'reviewerName', reviewer);
  return finishDecision(database, datasetId, 'reject', input.yakapId, 'open', 'rejected', input.note);
}

export async function removeMatch(database, datasetId, input) {
  const reviewer = reviewerOrThrow(input.reviewer);
  const transaction = database.transaction(['matches', 'auditLog'], 'readwrite');
  const complete = transactionResult(transaction);
  transaction.objectStore('matches').delete([datasetId, input.yakapId]);
  audit(transaction, datasetId, 'remove-match', [input.yakapId, input.alphaId], reviewer, input.note);
  await complete;
  await setAppSetting(database, 'reviewerName', reviewer);
  return finishDecision(database, datasetId, 'remove-match', input.yakapId, 'matched', 'unmatched', input.note);
}

export async function saveDependent(database, datasetId, input) {
  const reviewer = reviewerOrThrow(input.reviewer);
  const data = await getProcessedData(database, datasetId);
  if (data.matches.some(match => match.isPrimary && match.yakapId === input.yakapId)) {
    throw new Error('This YAKAP record is already matched as personnel. Remove it from matched before adding a dependent.');
  }
  const now = new Date().toISOString();
  const previous = data.dependents.find(item => item.yakapId === input.yakapId);
  const transaction = database.transaction(['dependents', 'auditLog'], 'readwrite');
  const complete = transactionResult(transaction);
  transaction.objectStore('dependents').put({
    datasetId, yakapId: input.yakapId, principalAlphaId: input.principalAlphaId,
    relationship: input.relationship, relationshipOther: input.relationshipOther || '',
    reviewer, note: input.note || '', createdAt: previous?.createdAt || now, updatedAt: now
  });
  audit(transaction, datasetId, previous ? 'dependent-edit' : 'dependent-add',
    [input.yakapId, input.principalAlphaId], reviewer, input.note);
  await complete;
  await setAppSetting(database, 'reviewerName', reviewer);
  return finishDecision(database, datasetId, 'dependent', input.yakapId, '', input.relationship, input.note);
}

export async function removeDependent(database, datasetId, input) {
  const reviewer = reviewerOrThrow(input.reviewer);
  const transaction = database.transaction(['dependents', 'auditLog'], 'readwrite');
  const complete = transactionResult(transaction);
  transaction.objectStore('dependents').delete([datasetId, input.yakapId]);
  audit(transaction, datasetId, 'dependent-remove', [input.yakapId, input.principalAlphaId], reviewer, input.note);
  await complete;
  return finishDecision(database, datasetId, 'dependent-remove', input.yakapId, 'dependent', 'unmatched', input.note);
}

export async function changeFacility(database, datasetId, input) {
  const reviewer = reviewerOrThrow(input.reviewer);
  const data = await getProcessedData(database, datasetId);
  const previous = data.facilityOverrides.find(item => item.facilityNorm === input.facilityNorm);
  const automatic = input.autoClass || previous?.autoClass || 'B';
  const changedAt = new Date().toISOString();
  const history = [...(previous?.history || []), {
    previousClass: previous?.class || automatic, newClass: input.class, reason: input.reason,
    timestamp: changedAt, recordsAffected: input.recordsAffected || 0, reviewer
  }];
  const transaction = database.transaction(['facilityOverrides', 'issues', 'auditLog'], 'readwrite');
  const complete = transactionResult(transaction);
  transaction.objectStore('facilityOverrides').put({
    datasetId, facilityNorm: input.facilityNorm, class: input.class, autoClass: automatic,
    reason: input.reason, reference: input.reference || '', changedAt, history, appliedInSnapshot: null, pending: false
  });
  transaction.objectStore('issues').put({
    datasetId, issueKey: `facility-override:${input.facilityNorm}`, type: 'facility-override',
    severity: 'Info', source: 'facility override', details: `${previous?.class || automatic} → ${input.class}: ${input.reason}`,
    status: 'Resolved', reviewer, note: input.reference || ''
  });
  audit(transaction, datasetId, 'override', [input.facilityNorm], reviewer, input.reason);
  await complete;
  await setAppSetting(database, 'reviewerName', reviewer);
  return finishDecision(database, datasetId, 'facility-class', input.facilityNorm, previous?.class || automatic,
    input.class, input.reason);
}

export async function resetFacility(database, datasetId, input) {
  const reviewer = reviewerOrThrow(input.reviewer);
  const transaction = database.transaction(['facilityOverrides', 'issues', 'auditLog'], 'readwrite');
  const complete = transactionResult(transaction);
  transaction.objectStore('facilityOverrides').delete([datasetId, input.facilityNorm]);
  transaction.objectStore('issues').put({
    datasetId, issueKey: `facility-override:${input.facilityNorm}`, type: 'facility-override',
    severity: 'Info', source: 'facility override', details: 'Reset to automatic classification',
    status: 'Resolved', reviewer, note: ''
  });
  audit(transaction, datasetId, 'override', [input.facilityNorm], reviewer, 'Reset to automatic classification');
  await complete;
  return finishDecision(database, datasetId, 'facility-class', input.facilityNorm, 'override', 'automatic');
}

export async function refreshDataset(database, datasetId) {
  const [dataset, data] = await Promise.all([getDataset(database, datasetId), getProcessedData(database, datasetId)]);
  const state = createReportState(data, dataset.prescribedStrength, data.facilityRules, 0);
  const version = (Math.max(0, ...data.snapshots.map(item => item.version)) + 1);
  const refreshedAt = new Date().toISOString();
  const transaction = database.transaction(['snapshots', 'auditLog', 'pendingChanges'], 'readwrite');
  const complete = transactionResult(transaction);
  transaction.objectStore('snapshots').put({
    datasetId, version, refreshedAt, figures: state.report, reconciliation: state.reconciliation,
    rulesHash: '', inputsHash: ''
  });
  audit(transaction, datasetId, 'refresh', [], '', `Refreshed version ${version}`);
  const pending = await requestResult(transaction.objectStore('pendingChanges').index('datasetId')
    .getAllKeys(IDBKeyRange.only(datasetId)));
  pending.forEach(key => transaction.objectStore('pendingChanges').delete(key));
  await complete;
  await saveDataset(database, {
    ...dataset,
    updatedAt: refreshedAt,
    lastSnapshotVersion: version,
    kpi: {
      C: state.report.C, D: state.report.D, E: state.report.E, F: state.report.F,
      G: state.report.G, H: state.report.H, records: data.alpha.length + data.yakap.length,
      enrolledPercent: `${state.report.F.toFixed(2)}%`,
      status: state.reconciliation.passed ? 'Valid' : 'Check failed'
    }
  });
  return { ...state, version, refreshedAt };
}

function audit(transaction, datasetId, action, ids, reviewer, note) {
  const ts = new Date().toISOString();
  transaction.objectStore('auditLog').put({
    datasetId, id: `${Date.now()}-${Math.random().toString(16).slice(2)}`, ts, action, ids, reviewer, note: note || ''
  });
}

async function finishDecision(database, datasetId, type, ref, from, to, note) {
  if (await getAppSetting(database, 'autoRefresh') !== false) return refreshDataset(database, datasetId);
  const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const transaction = database.transaction('pendingChanges', 'readwrite');
  const complete = transactionResult(transaction);
  transaction.objectStore('pendingChanges').put({
    datasetId, id, type, ref, from, to, note: note || '', createdAt: new Date().toISOString()
  });
  await complete;
  return null;
}

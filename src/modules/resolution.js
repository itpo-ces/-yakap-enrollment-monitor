import { getAppSetting } from '../storage/database.js';
import { rejectCandidate, removeDependent, removeMatch } from '../storage/decisions.js';
import { changed, formDialog, reviewFields } from './decision-ui.js';
import { openBulkFacilityDialog, openFacilityDialog, refreshReport } from './facility-resolution.js';
import { openBulkMatchDialog, openDependentDialog, openMatchDialog } from './manual-resolution.js';

export function initResolutionActions(route, model, context) {
  getAppSetting(context.database, 'reviewerName').then(reviewerName => {
    context.reviewerName = reviewerName || '';
  });
  document.querySelector('#main-content').onclick = event => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    dispatchAction(route, model, { ...context, model, reviewerName: context.reviewerName || '' }, button).catch(error => {
      changed(context.dataset.datasetId);
      const notice = document.createElement('div');
      notice.className = 'toast';
      notice.textContent = error instanceof Error ? error.message : String(error);
      document.body.append(notice);
      setTimeout(() => notice.remove(), 8000);
    });
  };
}

async function dispatchAction(route, model, context, button) {
  const action = button.dataset.action;
  if (action === 'add-match' || action === 'link-alpha') {
    await openMatchDialog(context, button.dataset.yakapId, button.dataset.alphaId || '');
  } else if (action === 'bulk-match') {
    await openBulkMatchDialog(context);
  } else if (action === 'link-yakap') {
    const record = model.notInYakap.find(item => item.id === button.dataset.alphaId);
    await openMatchDialog(context, record?.possibleMatches[0]?.yakapId || '', button.dataset.alphaId);
  } else if (action === 'reject-match' || action === 'remove-match') {
    await reviewerAction(action === 'reject-match' ? 'Reject possible match' : 'Remove from matched',
      context, button.dataset.yakapId, button.dataset.alphaId || '', action);
  } else if (['add-dependent', 'add-dependent-any', 'add-dependent-principal'].includes(action)) {
    await openDependentDialog(context, button.dataset.yakapId || '', button.dataset.alphaId || '');
  } else if (action === 'edit-dependent') {
    await openDependentDialog(context, button.dataset.yakapId, '', true);
  } else if (action === 'remove-dependent') {
    await reviewerAction('Remove dependent', context, button.dataset.yakapId, button.dataset.alphaId, action);
  } else if (action === 'change-facility') {
    await openFacilityDialog(context, button.dataset.yakapId);
  } else if (action === 'bulk-facility') {
    await openBulkFacilityDialog(context);
  } else if (action === 'refresh-report') {
    await refreshReport(context);
  }
}

async function reviewerAction(title, context, yakapId, alphaId, action) {
  const reviewer = await getAppSetting(context.database, 'reviewerName');
  await formDialog(title, `<p class="muted">This change updates all report modules immediately.</p>${reviewFields(reviewer)}`,
    async values => {
      const input = { yakapId, alphaId, reviewer: values.get('reviewer'), note: values.get('note') };
      if (action === 'reject-match') await rejectCandidate(context.database, context.dataset.datasetId, input);
      if (action === 'remove-match') await removeMatch(context.database, context.dataset.datasetId, input);
      if (action === 'remove-dependent') {
        await removeDependent(context.database, context.dataset.datasetId, {
          ...input, principalAlphaId: alphaId
        });
      }
      changed(context.dataset.datasetId);
    });
}

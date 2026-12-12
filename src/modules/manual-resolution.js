import { getAppSetting } from '../storage/database.js';
import { addManualMatch, rejectCandidate, removeMatch } from '../storage/decisions.js';
import { alphaLabel, changed, formDialog, fullName, recordSummary, reviewFields, showToast } from './decision-ui.js';
import { escapeHtml } from './table-view.js';

export async function openMatchDialog(context, yakapId, alphaId = '') {
  const manualAlphaLink = !yakapId && Boolean(alphaId);
  if (!yakapId && !manualAlphaLink) {
    showToast('Choose an unmatched YAKAP registration from the Not Found in PNP Alpha List module.');
    return;
  }
  const registration = context.model.yakap.find(item => item.id === yakapId);
  const availableRegistrations = manualAlphaLink ? context.model.notInAlpha : [];
  if (manualAlphaLink && !availableRegistrations.length) {
    throw new Error('No unmatched YAKAP registration is available to link.');
  }
  const suggested = context.model.notInAlpha.find(item => item.id === yakapId)?.possibleMatches
    .map(item => item.alphaId) || [];
  const candidates = context.model.alpha.filter(item => item.id === alphaId || suggested.includes(item.id));
  const options = candidates.length ? candidates : context.model.alpha;
  const reviewer = await getAppSetting(context.database, 'reviewerName');
  const yakapSection = manualAlphaLink
    ? `<section><h3>YAKAP registration</h3><label class="field"><span>Select registration</span>
      <select name="yakapId" required size="${Math.min(6, availableRegistrations.length)}">
      <option value="">Choose an unmatched registration</option>${availableRegistrations.map(item =>
        `<option value="${escapeHtml(item.id)}">${escapeHtml(`${fullName(item)} · ${item.memberPin || 'No PIN'} · row ${item.srcRow}`)}</option>`).join('')}</select>
      </label></section>`
    : `<section>${recordSummary('YAKAP registration', registration)}</section>`;
  const alphaSection = manualAlphaLink
    ? `<section>${recordSummary('Selected Alpha record', context.model.alpha.find(item => item.id === alphaId))}</section>`
    : `<section><h3>Candidate Alpha record</h3><label class="field"><span>Select personnel</span>
      <select name="alphaId" required size="${Math.min(4, options.length)}">${options.map(item =>
        `<option value="${escapeHtml(item.id)}"${item.id === alphaId ? ' selected' : ''}>${escapeHtml(alphaLabel(item))}</option>`).join('')}</select>
      </label></section>`;
  const fields = `<div class="comparison-grid">${yakapSection}${alphaSection}</div>${reviewFields(reviewer)}
    <label class="field checkbox-field"><span><input type="checkbox" name="verified" required>
    I verified this is the same person</span></label>`;
  await formDialog(manualAlphaLink ? 'Compare and link manually' : 'Compare and add to Matched', fields, async values => {
    const selectedYakapId = String(values.get('yakapId') || yakapId);
    const selectedAlphaId = String(values.get('alphaId') || alphaId);
    const reviewerName = values.get('reviewer');
    await addManualMatch(context.database, context.dataset.datasetId, {
      yakapId: selectedYakapId, alphaId: selectedAlphaId, reviewer: reviewerName, note: values.get('note')
    });
    changed(context.dataset.datasetId);
    showToast('Record added to Matched.', async () => {
      await removeMatch(context.database, context.dataset.datasetId, {
        yakapId: selectedYakapId, alphaId: selectedAlphaId, reviewer: reviewerName, note: 'Undo manual match'
      });
      changed(context.dataset.datasetId);
    });
  });
}
export async function openBulkMatchDialog(context) {
  const eligible = context.model.notInAlpha.filter(item => item.possibleMatches.length === 1);
  if (!eligible.length) throw new Error('No unmatched registrations with exactly one candidate are available.');
  const reviewer = await getAppSetting(context.database, 'reviewerName');
  const fields = `<fieldset class="choice-group bulk-list"><legend>Select rows</legend>${eligible.map(item =>
    `<label><input type="checkbox" name="yakapId" value="${escapeHtml(item.id)}"> ${escapeHtml(fullName(item))}
      → ${escapeHtml(item.possibleBadge)}</label>`).join('')}</fieldset>
    <fieldset class="choice-group"><legend>Bulk action</legend><label><input type="radio" name="bulkAction"
      value="add" checked> Add to Matched</label><label><input type="radio" name="bulkAction" value="reject">
      Reject possible match</label></fieldset>${reviewFields(reviewer)}
    <label class="field checkbox-field"><span><input type="checkbox" name="verified" required>
    I reviewed every selected candidate</span></label>`;
  await formDialog('Bulk review possible matches', fields, async values => {
    const selected = values.getAll('yakapId');
    if (!selected.length) throw new Error('Select at least one registration.');
    for (const yakapId of selected) {
      const row = eligible.find(item => item.id === yakapId);
      const input = {
        yakapId, alphaId: row.possibleMatches[0].alphaId, reviewer: values.get('reviewer'),
        note: values.get('note')
      };
      if (values.get('bulkAction') === 'add') await addManualMatch(context.database, context.dataset.datasetId, input);
      else await rejectCandidate(context.database, context.dataset.datasetId, input);
    }
    changed(context.dataset.datasetId);
    showToast(`${selected.length} possible matches reviewed.`);
  });
}

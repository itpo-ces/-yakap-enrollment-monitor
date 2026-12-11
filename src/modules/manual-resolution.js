import { getAppSetting } from '../storage/database.js';
import { addManualMatch, rejectCandidate, removeDependent, removeMatch, saveDependent } from '../storage/decisions.js';
import { alphaLabel, changed, formDialog, fullName, recordSummary, reviewFields, showToast, titleCase } from './decision-ui.js';
import { escapeHtml } from './table-view.js';
import { getDatasetSettings } from '../storage/workspace.js';

export async function openMatchDialog(context, yakapId, alphaId = '') {
  if (!yakapId) {
    showToast('Choose an unmatched YAKAP registration from the Not Found in PNP Alpha List module.');
    return;
  }
  const registration = context.model.yakap.find(item => item.id === yakapId);
  const suggested = context.model.notInAlpha.find(item => item.id === yakapId)?.possibleMatches
    .map(item => item.alphaId) || [];
  const candidates = context.model.alpha.filter(item => item.id === alphaId || suggested.includes(item.id));
  const options = candidates.length ? candidates : context.model.alpha;
  const reviewer = await getAppSetting(context.database, 'reviewerName');
  const fields = `<div class="comparison-grid"><section>${recordSummary('YAKAP registration', registration)}</section>
    <section><h3>Candidate Alpha record</h3><label class="field"><span>Select personnel</span>
    <select name="alphaId" required size="${Math.min(4, options.length)}">${options.map(item =>
      `<option value="${escapeHtml(item.id)}"${item.id === alphaId ? ' selected' : ''}>${escapeHtml(alphaLabel(item))}</option>`).join('')}</select>
    </label></section></div>${reviewFields(reviewer)}
    <label class="field checkbox-field"><span><input type="checkbox" name="verified" required>
    I verified this is the same person</span></label>`;
  await formDialog('Compare and add to Matched', fields, async values => {
    const selectedAlphaId = String(values.get('alphaId'));
    const reviewerName = values.get('reviewer');
    await addManualMatch(context.database, context.dataset.datasetId, {
      yakapId, alphaId: selectedAlphaId, reviewer: reviewerName, note: values.get('note')
    });
    changed(context.dataset.datasetId);
    showToast('Record added to Matched.', async () => {
      await removeMatch(context.database, context.dataset.datasetId, {
        yakapId, alphaId: selectedAlphaId, reviewer: reviewerName, note: 'Undo manual match'
      });
      changed(context.dataset.datasetId);
    });
  });
}

export async function openDependentDialog(context, yakapId = '', alphaId = '', editing = false) {
  const existing = context.model.dependents.find(item => item.yakapId === yakapId);
  const available = existing ? [existing.dependent] : context.model.notInAlpha.filter(item => !yakapId || item.id === yakapId);
  if (!available.length) throw new Error('No unmatched YAKAP registration is available to add as a dependent.');
  if (!existing && available[0].possibleMatches?.length) {
    throw new Error('This registration has a possible personnel match. Review the possible match before linking it as a dependent.');
  }
  const registration = available[0];
  const [reviewer, settings] = await Promise.all([
    getAppSetting(context.database, 'reviewerName'),
    getDatasetSettings(context.database, context.dataset.datasetId)
  ]);
  const principals = suggestedPrincipals(context.model.alpha, registration);
  const fields = `<div class="comparison-grid"><section>${recordSummary('YAKAP dependent', registration)}</section>
    <section><h3>Principal</h3><label class="field"><span>Search by badge, name or Sub Unit</span>
      <input type="search" data-principal-search placeholder="Start typing"></label>
      <label class="field"><span>Selected principal</span><select name="principalAlphaId" required data-principal-options>
      ${principalOptions(principals, alphaId || existing?.principalAlphaId)}</select></label>
      <p class="muted">Suggestions are assistive only and are never preselected.</p></section></div>
    ${available.length > 1 ? `<label class="field"><span>YAKAP record</span><select name="yakapId">${available.map(item =>
      `<option value="${escapeHtml(item.id)}">${escapeHtml(fullName(item))}</option>`).join('')}</select></label>` : ''}
    <label class="field"><span>Relationship</span><select name="relationship" required>${settings.relationships
      .map(label => ({ label, value: label.toLowerCase() })).map(item =>
        `<option value="${escapeHtml(item.value)}"${existing?.relationship === item.value ? ' selected' : ''}>${escapeHtml(item.label)}</option>`).join('')}</select></label>
    <label class="field"><span>Other relationship</span><input name="relationshipOther" maxlength="60"
      value="${escapeHtml(existing?.relationshipOther || '')}"></label>${reviewFields(reviewer, existing?.note || '')}
    <label class="field checkbox-field"><span><input type="checkbox" name="verified" required>
    I verified this person is a dependent of the selected personnel</span></label>`;
  const dialog = await formDialog(editing ? 'Edit dependent' : 'Add as Dependent', fields, async values => {
    const finalYakapId = String(values.get('yakapId') || registration.id);
    const principalAlphaId = String(values.get('principalAlphaId'));
    const relationship = String(values.get('relationship'));
    if (relationship === 'other' && String(values.get('relationshipOther')).trim().length < 2) {
      throw new Error('Describe the Other relationship.');
    }

    const reviewerName = values.get('reviewer');
    await saveDependent(context.database, context.dataset.datasetId, {
      yakapId: finalYakapId, principalAlphaId, relationship, relationshipOther: values.get('relationshipOther'),
      reviewer: reviewerName, note: values.get('note')
    });
    changed(context.dataset.datasetId);
    showToast(editing ? 'Dependent updated.' : 'Dependent added.', async () => {
      await removeDependent(context.database, context.dataset.datasetId, {
        yakapId: finalYakapId, principalAlphaId, reviewer: reviewerName, note: 'Undo dependent decision'
      });
      changed(context.dataset.datasetId);
    });
  });
  dialog.querySelector('[data-principal-search]').addEventListener('input', event => {
    const needle = event.target.value.toLowerCase();
    const filtered = context.model.alpha.filter(item => alphaLabel(item).toLowerCase().includes(needle));
    dialog.querySelector('[data-principal-options]').innerHTML = principalOptions(filtered, '');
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

function suggestedPrincipals(alpha, dependent) {
  return alpha.map(item => ({ item, score: scorePrincipal(item, dependent) }))
    .sort((left, right) => right.score - left.score || fullName(left.item).localeCompare(fullName(right.item)))
    .slice(0, 50).map(row => row.item);
}

function scorePrincipal(alpha, dependent) {
  if (alpha.nLast === dependent.nLast) return 3;
  if (alpha.nMiddle === dependent.nLast) return 2;
  if (alpha.nLast === dependent.nMiddle) return 1;
  return 0;
}

function principalOptions(principals, selected) {
  return `<option value="">Choose a principal</option>${principals.map(item =>
    `<option value="${escapeHtml(item.id)}"${item.id === selected ? ' selected' : ''}>${escapeHtml(alphaLabel(item))}</option>`).join('')}`;
}

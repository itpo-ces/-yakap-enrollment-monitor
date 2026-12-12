import { getAppSetting } from '../storage/database.js';
import { removeDependent, saveDependent } from '../storage/decisions.js';
import { getDatasetSettings } from '../storage/workspace.js';
import { changed, formDialog, reviewFields, showToast } from './decision-ui.js';
import {
  dependentOptions, dependentRecordSummary, principalChoices, principalOptions, principalSuggestions,
  principalSummary, searchDependents, suggestedPrincipals
} from './dependent-dialog-ui.js';
import { escapeHtml } from './table-view.js';
import { openMatchDialog } from './manual-resolution.js';

export async function openDependentDialog(context, yakapId = '', alphaId = '', editing = false) {
  const existing = context.model.dependents.find(item => item.yakapId === yakapId);
  const available = existing ? [existing.dependent] : context.model.notInAlpha.filter(item => !yakapId || item.id === yakapId);
  if (!available.length) throw new Error('No unmatched YAKAP registration is available to add as a dependent.');
  const initialRegistration = available[0];
  const [reviewer, settings] = await Promise.all([
    getAppSetting(context.database, 'reviewerName'),
    getDatasetSettings(context.database, context.dataset.datasetId)
  ]);
  const selectedPrincipal = alphaId || existing?.principalAlphaId || '';
  const fields = dependentFields(available, initialRegistration, selectedPrincipal, settings, existing, reviewer, context);
  const dialog = await formDialog(editing ? 'Edit dependent' : 'Add as Dependent', fields, async values => {
    const finalYakapId = String(values.get('yakapId') || initialRegistration.id);
    const selectedRegistration = available.find(item => item.id === finalYakapId);
    if (!selectedRegistration) throw new Error('Choose an unmatched YAKAP registration.');
    if (!existing && selectedRegistration.possibleMatches?.length) {
      throw new Error('Review the possible personnel match before adding this record as a dependent.');
    }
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
  wireDependentDialog(dialog, context, available, initialRegistration, selectedPrincipal, existing, editing);
}

function dependentFields(available, registration, selectedPrincipal, settings, existing, reviewer, context) {
  const picker = available.length > 1 ? `<section class="dependent-step">
    <div class="step-heading"><span class="step-number">1</span><div><h3>Choose the YAKAP registration</h3>
    <p>Search unmatched registrations by name, PIN or barangay.</p></div></div>
    <label class="field"><span>Search unmatched registrations</span>
      <input type="search" data-dependent-search placeholder="Name, Member PIN or barangay" autocomplete="off"></label>
    <label class="field"><span>YAKAP registration</span><select name="yakapId" required data-dependent-options
      data-select-search-external>${dependentOptions(available, registration.id)}</select></label>
    <p class="picker-result muted" data-dependent-result>${available.length} unmatched registrations available</p>
  </section>` : '';
  return `<p class="dialog-intro">${existing
    ? 'Review the person and principal together, then save any corrected details.'
    : 'Record a verified family relationship. Dependents are disclosed separately and are never counted as PNP personnel.'}</p>
    ${picker}<div class="dependent-workflow">
      <section class="dependent-step" data-dependent-record>${dependentRecordSummary(registration, available.length === 1)}</section>
      <section class="dependent-step dependent-principal-step">
        <div class="step-heading"><span class="step-number">2</span><div><h3>Choose the PNP principal</h3>
        <p>Search the Alpha List, or use a surname suggestion as a shortcut—not evidence.</p></div></div>
        <div data-principal-suggestions>${principalSuggestions(context.model.alpha, registration, selectedPrincipal)}</div>
        <label class="field"><span>Search principals by badge, name or Sub Unit</span>
          <input type="search" data-principal-search placeholder="Exact badge, personnel name or Sub Unit" autocomplete="off"></label>
        <label class="field"><span>Selected principal</span><select name="principalAlphaId" required data-principal-options
          data-select-search-external>${principalOptions(principalChoices(context.model.alpha, registration, selectedPrincipal), selectedPrincipal)}</select></label>
        <p class="picker-result muted" data-principal-result>${selectedPrincipal ? 'Selected principal shown below.' : 'Suggestions are optional and are never selected automatically.'}</p>
        <div data-principal-summary>${principalSummary(context, selectedPrincipal)}</div>
      </section>
    </div><section class="dependent-step dependent-final-step">
      <div class="step-heading"><span class="step-number">3</span><div><h3>Confirm the relationship</h3>
      <p>Reviewer details and verification are required before this can be saved.</p></div></div>
      <div class="form-grid"><label class="field"><span>Relationship</span><select name="relationship" required>
        ${settings.relationships.map(label => ({ label, value: label.toLowerCase() })).map(item =>
          `<option value="${escapeHtml(item.value)}"${existing?.relationship === item.value ? ' selected' : ''}>${escapeHtml(item.label)}</option>`).join('')}</select></label>
        <label class="field" data-other-relationship${existing?.relationship === 'other' ? '' : ' hidden'}>
          <span>Describe other relationship</span><input name="relationshipOther" maxlength="60"
          value="${escapeHtml(existing?.relationshipOther || '')}"></label></div>
      ${reviewFields(reviewer, existing?.note || '')}<div data-dependent-warning></div>
      <label class="field checkbox-field verification-field"><span><input type="checkbox" name="verified" required>
      I verified this person is a dependent of the selected principal</span></label>
    </section>`;
}

function wireDependentDialog(dialog, context, available, initialRegistration, selectedPrincipal, existing, editing) {
  dialog.querySelector('form').classList.add('dependent-dialog-form');
  dialog.querySelector('.primary').textContent = editing ? 'Save changes' : 'Add dependent';
  const dependentSelect = dialog.querySelector('[data-dependent-options]');
  const principalSelect = dialog.querySelector('[data-principal-options]');
  const principalSearch = dialog.querySelector('[data-principal-search]');
  let selectedRegistration = initialRegistration;
  const syncPrincipalSummary = () => {
    dialog.querySelector('[data-principal-summary]').innerHTML = principalSummary(context, principalSelect.value);
  };
  const syncPrincipalOptions = query => {
    const previous = principalSelect.value;
    const choices = principalChoices(context.model.alpha, selectedRegistration, previous, query);
    principalSelect.innerHTML = principalOptions(choices, previous);
    const count = query ? choices.length : suggestedPrincipals(context.model.alpha, selectedRegistration).length;
    dialog.querySelector('[data-principal-result]').textContent = query
      ? `${count} principal${count === 1 ? '' : 's'} match this search.`
      : 'Suggestions are optional; search to find any principal.';
    syncPrincipalSummary();
  };
  const syncWarning = () => {
    const flagged = !existing && selectedRegistration.possibleMatches?.length;
    const warning = dialog.querySelector('[data-dependent-warning]');
    warning.innerHTML = flagged
      ? `<div class="dependent-warning" role="alert"><strong>Possible personnel match found</strong>
        <p>This registration may belong to PNP personnel. Resolve that match before recording a dependent.</p>
        <button class="button ghost" type="button" data-review-possible>Review possible match</button></div>`
      : '';
    dialog.querySelector('.primary').disabled = Boolean(flagged);
    warning.querySelector('[data-review-possible]')?.addEventListener('click', () =>
      openMatchDialog(context, selectedRegistration.id));
  };
  const syncRegistration = () => {
    const selectedId = dependentSelect?.value || initialRegistration.id;
    selectedRegistration = available.find(item => item.id === selectedId) || initialRegistration;
    dialog.querySelector('[data-dependent-record]').innerHTML = dependentRecordSummary(selectedRegistration, available.length === 1);
    dialog.querySelector('[data-principal-suggestions]').innerHTML = principalSuggestions(
      context.model.alpha, selectedRegistration, principalSelect.value
    );
    syncPrincipalOptions(principalSearch.value);
    syncWarning();
  };
  dependentSelect?.addEventListener('change', syncRegistration);
  dialog.querySelector('[data-dependent-search]')?.addEventListener('input', event => {
    const filtered = searchDependents(available, event.target.value);
    dependentSelect.innerHTML = dependentOptions(filtered, dependentSelect.value);
    dialog.querySelector('[data-dependent-result]').textContent =
      `${filtered.length} registration${filtered.length === 1 ? '' : 's'} match this search.`;
    if (filtered.length) syncRegistration();
  });
  principalSearch.addEventListener('input', event => syncPrincipalOptions(event.target.value));
  principalSelect.addEventListener('change', () => {
    syncPrincipalSummary();
    dialog.querySelector('[data-principal-suggestions]').innerHTML = principalSuggestions(
      context.model.alpha, selectedRegistration, principalSelect.value
    );
  });
  dialog.querySelector('[data-principal-suggestions]').addEventListener('click', event => {
    const button = event.target.closest('[data-select-principal]');
    if (!button) return;
    principalSelect.value = button.dataset.selectPrincipal;
    syncPrincipalSummary();
    principalSelect.focus();
  });
  const relationship = dialog.querySelector('[name="relationship"]');
  relationship.addEventListener('change', () => {
    const other = dialog.querySelector('[data-other-relationship]');
    other.hidden = relationship.value !== 'other';
    other.querySelector('input').required = relationship.value === 'other';
  });
  if (selectedPrincipal) syncPrincipalSummary();
  syncWarning();
}

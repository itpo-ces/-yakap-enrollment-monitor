import { getAppSetting } from '../storage/database.js';
import { changeFacility, refreshDataset, resetFacility } from '../storage/decisions.js';
import { changed, formDialog, reviewFields, showToast } from './decision-ui.js';
import { escapeHtml } from './table-view.js';

export async function openFacilityDialog(context, yakapId) {
  const registration = context.model.yakap.find(item => item.id === yakapId);
  const facility = context.model.facilities.find(item => item.normalized === registration.facilityNorm) || {
    name: registration.facility || '', normalized: registration.facilityNorm || '(blank)',
    class: 'B', basis: 'automatic', count: 0
  };
  const reviewer = await getAppSetting(context.database, 'reviewerName');
  const fields = `<p><strong>${escapeHtml(facility.name || '(Blank facility)')}</strong><br>
    ${facility.count} confirmed enrolled personnel · Current Class ${escapeHtml(facility.class)}
    (${escapeHtml(facility.basis)})</p><fieldset class="choice-group"><legend>New classification</legend>
    ${['A', 'B', 'C'].map(value => `<label><input type="radio" name="class" value="${value}" required
      ${value === facility.class ? 'checked' : ''}> Class ${value}</label>`).join('')}</fieldset>
    <div class="impact-preview"><strong>Impact preview</strong><p id="impact-copy">${impact(context.model.snapshot.figures, facility.class, facility.class, facility.count)}</p></div>
    <label class="field"><span>Reason / source</span><textarea name="reason" required minlength="2" maxlength="240"></textarea></label>
    <label class="field"><span>Reference / attachment note</span><input name="reference" maxlength="160"></label>
    ${reviewFields(reviewer)}`;
  const dialog = await formDialog('Change facility classification', fields, async values => {
    const previous = facility.class;
    const reviewerName = values.get('reviewer');
    await changeFacility(context.database, context.dataset.datasetId, {
      facilityNorm: facility.normalized, autoClass: facility.override?.autoClass || previous,
      class: values.get('class'), reason: values.get('reason'), reference: values.get('reference'),
      recordsAffected: facility.count, reviewer: reviewerName
    });
    changed(context.dataset.datasetId);
    showToast(`Facility moved to Class ${values.get('class')}.`, async () => {
      if (facility.overridden) {
        await changeFacility(context.database, context.dataset.datasetId, {
          facilityNorm: facility.normalized, autoClass: facility.override.autoClass, class: previous,
          reason: 'Undo reclassification', reference: facility.override.reference || '',
          recordsAffected: facility.count, reviewer: reviewerName
        });
      } else {
        await resetFacility(context.database, context.dataset.datasetId, {
          facilityNorm: facility.normalized, reviewer: reviewerName
        });
      }
      changed(context.dataset.datasetId);
    });
  });
  dialog.querySelectorAll('[name="class"]').forEach(input => input.addEventListener('change', event => {
    dialog.querySelector('#impact-copy').textContent = impact(
      context.model.snapshot.figures, facility.class, event.target.value, facility.count);
  }));
}

export async function openBulkFacilityDialog(context) {
  const reviewer = await getAppSetting(context.database, 'reviewerName');
  const fields = `<fieldset class="choice-group bulk-list"><legend>Facilities</legend>
    ${context.model.facilities.map(item => `<label><input type="checkbox" name="facilityNorm"
      value="${escapeHtml(item.normalized)}"> ${escapeHtml(item.name || '(Blank facility)')}
      · Class ${escapeHtml(item.class)} · ${item.count}</label>`).join('')}</fieldset>
    <fieldset class="choice-group"><legend>New classification</legend>${['A', 'B', 'C'].map(value =>
      `<label><input type="radio" name="class" value="${value}" required> Class ${value}</label>`).join('')}</fieldset>
    <label class="field"><span>Reason / source</span><textarea name="reason" required minlength="2"></textarea></label>
    ${reviewFields(reviewer)}`;
  await formDialog('Bulk facility classification', fields, async values => {
    const selected = values.getAll('facilityNorm');
    if (!selected.length) throw new Error('Select at least one facility.');
    for (const normalized of selected) {
      const facility = context.model.facilities.find(item => item.normalized === normalized);
      await changeFacility(context.database, context.dataset.datasetId, {
        facilityNorm: normalized, autoClass: facility.override?.autoClass || facility.class,
        class: values.get('class'), reason: values.get('reason'), recordsAffected: facility.count,
        reviewer: values.get('reviewer'), reference: ''
      });
    }
    changed(context.dataset.datasetId);
    showToast(`${selected.length} facilities reclassified.`);
  });
}

export async function refreshReport(context) {
  const status = document.querySelector('.sync-status');
  if (status) status.innerHTML = '<span class="status-dot warning"></span>Updating…';
  await refreshDataset(context.database, context.dataset.datasetId);
  changed(context.dataset.datasetId);
  showToast('Report refreshed and reconciled.');
}

function impact(report, from, to, count) {
  const c = report.C + (from === 'A' ? -count : 0) + (to === 'A' ? count : 0);
  const d = report.D + (from === 'B' ? -count : 0) + (to === 'B' ? count : 0);
  const classC = report.classCEnrolled + (from === 'C' ? -count : 0) + (to === 'C' ? count : 0);
  return `C ${report.C} → ${c}; D ${report.D} → ${d}; E ${report.E} → ${c + d}; G ${report.G} → ${report.B - c - d}; Class C disclosure ${report.classCEnrolled} → ${classC}.`;
}

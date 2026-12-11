import { issueSummary } from './view-model.js';
import { emptyModule, escapeHtml, mountVirtualTable, pageHeading } from './table-view.js';

const suggestedActions = {
  'uncertain-match': 'Review both source records before a manual decision.',
  'duplicate-registration': 'Confirm the duplicate and retain one primary registration.',
  'conflicting-enrollment': 'Verify which enrollment record is current.',
  'duplicate-badge': 'Correct the source data before the next import.',
  'missing-badge': 'Confirm whether the Badge Number is available.',
  'facility-verification': 'Verify and classify the facility.',
  'facility-override': 'Review the recorded reason, source, and prior classification.',
  'ambiguous-yes-no': 'Confirm the original Yes/No value.',
  'pin-11-digit': 'Check that the Member PIN is stored as 12-character text.',
  'duplicate-unmatched-name': 'Review possible duplicate registration records.'
};

export function validationPage(dataset, model) {
  if (!model.snapshot) return pageHeading(dataset.periodDate, 'Data Validation') +
    emptyModule('▣', 'No validation run yet', 'Process an import to create validation issues and integrity checks.');
  const summary = issueSummary(model.issues);
  const failed = model.snapshot.reconciliation.checks.filter(check => !check.passed);
  return `${pageHeading(dataset.periodDate, 'Data Validation')}<section class="card reconciliation-block">
    <div class="section-heading"><h2>Reconciliation check</h2><strong class="${failed.length ? 'danger-text' : 'success-text'}">
    ${failed.length ? '✗ Check failed' : '✓ Reconciled'}</strong></div>
    <ul class="check-list">${model.snapshot.reconciliation.checks.map(check =>
      `<li><span>${check.passed ? '✓' : '✗'}</span> ${escapeHtml(checkLabel(check.id))}<strong>${check.passed ? 'Pass' : 'Fail'}</strong></li>`).join('')}</ul>
    </section><section class="validation-counts">${issueCards(summary)}</section>
    <section class="card table-card"><div class="section-heading"><div><h2>Detailed issues</h2>
    <p class="muted">Read-only validation results from the last processed snapshot.</p></div></div><div id="validation-table"></div></section>`;
}

export function initValidation(model) {
  mountVirtualTable(document.querySelector('#validation-table'), {
    label: 'validation issues',
    rows: model.issues.map(issue => ({
      ...issue,
      issueType: issue.type.replaceAll('-', ' '), sourceRow: issue.srcRow,
      suggestedAction: suggestedActions[issue.type] || 'Review the source record and supporting information.'
    })),
    columns: [
      { key: 'issueType', label: 'Issue Type' }, { key: 'severity', label: 'Severity' },
      { key: 'source', label: 'Source' }, { key: 'sourceRow', label: 'Source Row' },
      { key: 'name', label: 'Name' }, { key: 'details', label: 'Details' },
      { key: 'suggestedAction', label: 'Suggested Action' }, { key: 'status', label: 'Status' }
    ],
    filters: ['severity', 'issueType', 'status'], mobileColumns: 5
  });
}

function issueCards(summary) {
  return ['High', 'Medium', 'Low', 'Info'].map(severity =>
    `<article class="card issue-card"><span>${severity}</span><strong>${summary[severity] || 0}</strong></article>`).join('');
}

function checkLabel(id) {
  return {
    yakap: 'YAKAP row reconciliation', alpha: 'Alpha row reconciliation',
    facilities: 'Facility Breakdown total', strength: 'Prescribed strength retained', pending: 'No pending changes'
  }[id] || id;
}

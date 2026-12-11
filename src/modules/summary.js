import { alternateEnrollment } from './view-model.js';
import { emptyModule, escapeHtml, pageHeading } from './table-view.js';

export function summaryPage(dataset, model) {
  const snapshot = model.snapshot;
  if (!snapshot) return pageHeading(dataset.periodDate, 'Enrollment Summary Report') +
    emptyModule('◫', 'No report yet', 'Process both import files to create a reconciled report.', '<a class="button primary" href="#/import">Go to Import</a>');
  const { figures: report, reconciliation } = snapshot;
  const percent = value => report.B ? `${value.toFixed(2)}%` : '—';
  const rows = [
    ['A', 'Office', dataset.unit], ['B', 'Total Strength', report.B],
    ['C', 'Enrolled at PRO', report.C], ['D', 'Enrolled at Other Institutions/Hospitals', report.D],
    ['E', 'Total Number Enrolled in YAKAP PhilHealth', report.E],
    ['F', 'Percentage', percent(report.F)], ['G', 'Variance – Numerical', report.G],
    ['H', 'Percentage of Variance', percent(report.H)]
  ];
  const failed = reconciliation.checks.filter(check => !check.passed).map(check => check.id);
  return `${pageHeading(dataset.periodDate, 'Enrollment Summary Report', '<button class="button compact" id="print-summary">Print / Save as PDF</button>')}
    <section class="report-status ${reconciliation.passed ? 'valid' : 'invalid'}" role="status">
      <strong>${reconciliation.passed ? '✓ Valid' : `✗ Check failed: ${escapeHtml(failed.join(', '))}`}</strong>
      <span>Last refreshed ${escapeHtml(formatStamp(snapshot.refreshedAt))} · v${snapshot.version}</span></section>
    <section class="kpi-grid" aria-label="Enrollment highlights">
      ${kpi('Enrolled', report.E, 'Confirmed Class A + B')}
      ${kpi('Enrollment rate', percent(report.F), `of ${report.B.toLocaleString()} prescribed strength`)}
      ${kpi('Variance', report.G, percent(report.H) === '—' ? 'No prescribed strength' : `${percent(report.H)} remaining`)}
    </section>
    <div class="summary-layout"><section class="card"><h2>Prescribed report</h2><div class="table-scroll">
      <table class="report-table"><thead><tr><th>Ref.</th><th>Particulars</th><th>Value / Formula</th></tr></thead>
      <tbody>${rows.map(([ref, label, value]) => `<tr><th scope="row">${ref}</th><td>${escapeHtml(label)}</td>
      <td>${escapeHtml(value)}</td></tr>`).join('')}</tbody></table></div></section>
      ${donut(report)}</div>
    <section class="card disclosure-panel"><h2>Disclosures</h2>${disclosures(model, dataset)}</section>`;
}

export function initSummary() {
  document.querySelector('#print-summary')?.addEventListener('click', () => window.print());
}

function kpi(label, value, detail) {
  return `<article class="card kpi-card"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong><small>${escapeHtml(detail)}</small></article>`;
}

function donut(report) {
  const classC = report.classCEnrolled;
  const notEnrolled = Math.max(0, report.confirmedCount - report.E - classC);
  const total = report.E + classC + notEnrolled;
  const a = total ? report.C / total * 360 : 0;
  const b = total ? report.D / total * 360 : 0;
  const c = total ? classC / total * 360 : 0;
  const style = `--a:${a}deg;--b:${a + b}deg;--c:${a + b + c}deg`;
  return `<section class="card chart-card"><h2>Confirmed personnel</h2><div class="donut" style="${style}" role="img"
    aria-label="PRO ${report.C}, other ${report.D}, verification ${classC}, not enrolled ${notEnrolled}"></div>
    <ul class="chart-legend"><li>PNP facilities <strong>${report.C}</strong></li><li>Other facilities <strong>${report.D}</strong></li>
    <li>For verification <strong>${classC}</strong></li><li>Not enrolled <strong>${notEnrolled}</strong></li></ul></section>`;
}

function disclosures(model, dataset) {
  const { figures: report } = model.snapshot;
  const alternate = alternateEnrollment(report);
  const items = [
    ['Alpha List actual count vs prescribed', `${report.confirmedCount + report.notInYakapCount} vs ${report.B}; discrepancy ${(report.confirmedCount + report.notInYakapCount) - report.B}`],
    ['Confirmed matched personnel', `${report.confirmedCount}; Member = No: ${report.matchedMemberNo}; Member = VERIFY: ${model.confirmed.filter(row => row.yakap.memberStd === 'VERIFY').length}`],
    ['Enrolled facility for verification', `${report.classCEnrolled}; alternate percentage if included: ${alternate === null ? '—' : `${alternate.toFixed(2)}%`}`],
    ['Enrolled with FPE = Yes', `${report.fpeYes} (information only)`],
    ['Unmatched registration records', `${report.notInAlphaCount}; possible matches: ${model.notInAlpha.filter(row => row.possibleMatches.length).length}`],
    ['Dependents', `${report.dependentCount || 0} recorded; ${report.dependentMemberYes || 0} YAKAP Member = Yes; ${new Set(model.dependents.map(item => item.principalAlphaId)).size} principals (not counted as personnel)`],
    ['Alpha personnel with no registration', report.notInYakapCount],
    ['Excluded duplicate registrations', report.duplicateCount],
    ['Conflicting enrollment records', model.issues.filter(issue => issue.type === 'conflicting-enrollment').length],
    ['Reconciliation', model.snapshot.reconciliation.passed ? '✓ Passed' : '✗ Failed']
  ];
  return `<dl class="disclosure-list">${items.map(([term, detail]) => `<div><dt>${escapeHtml(term)}</dt><dd>${escapeHtml(detail)}</dd></div>`).join('')}</dl>
    <p class="muted report-note">Source: ${escapeHtml(dataset.unit)} dataset. Class C is disclosed but excluded from C and D.</p>`;
}

function formatStamp(value) {
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? value : date.toLocaleString();
}

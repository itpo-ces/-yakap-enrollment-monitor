import { emptyModule, escapeHtml, mountVirtualTable, pageHeading } from './table-view.js';
import { initResolutionActions } from './resolution.js';

export function facilitiesPage(dataset, model) {
  if (!model.snapshot) return pageHeading(dataset.periodDate, 'Facility Breakdown') +
    emptyModule('+', 'No facility breakdown yet', 'Process an import to classify enrolled facilities.');
  const facilities = model.facilities;
  const classLabels = { A: 'PNP facilities', B: 'Other institutions', C: 'For verification' };
  const totals = ['A', 'B', 'C'].map(className => ({
    className, count: facilities.filter(row => row.class === className).reduce((sum, row) => sum + row.count, 0),
    facilityCount: facilities.filter(row => row.class === className).length
  }));
  const expected = model.snapshot.figures.E + model.snapshot.figures.classCEnrolled;
  const actual = facilities.reduce((sum, row) => sum + row.count, 0);
  return `${pageHeading(dataset.periodDate, 'Facility Breakdown',
    '<button class="button compact" data-action="bulk-facility">Bulk change</button>')}<section class="facility-totals">
    ${totals.map(item => `<article class="card facility-total class-${item.className.toLowerCase()}">
    <span><b class="class-badge class-${item.className.toLowerCase()}">Class ${item.className}</b>${classLabels[item.className]}</span><strong>${item.count}</strong>
    <small>${item.facilityCount} ${item.facilityCount === 1 ? 'facility' : 'facilities'}</small></article>`).join('')}</section>
    <section class="report-status ${actual === expected ? 'valid' : 'invalid'}"><strong>${actual === expected ? '✓ Reconciled' : '✗ Check failed'}</strong>
    <span>Facility total ${actual} · expected ${expected}</span></section>
    <div class="facility-layout"><section class="card table-card"><div id="facilities-table"></div></section>${facilityChart(facilities)}</div>
    <dialog id="record-drawer" aria-label="Facility details"></dialog>`;
}

export function initFacilities(model, context) {
  mountVirtualTable(document.querySelector('#facilities-table'), {
    label: 'facilities',
    rows: model.facilities.map(facility => ({
      ...facility, name: facility.name || '(Blank facility)', classification: `Class ${facility.class}`,
      basis: facility.basis, enrolled: facility.count,
      overridden: facility.overridden ? 'Overridden' : '', original: facility,
      _tableId: facility.normalized
    })),
    columns: [
      { key: 'name', label: 'Facility Name' },
      { key: 'classification', label: 'Classification' },
      { key: 'enrolled', label: 'Confirmed Enrolled' },
      { key: 'basis', label: 'Classification Basis' },
      { key: 'overridden', label: 'Override' }
    ],
    filters: ['classification', 'overridden'], mobileColumns: 5, onSelect: row => showFacility(row, model)
  });
  initResolutionActions('facilities', model, context);
}

function showFacility(row, model) {
  const match = model.confirmed.find(item => item.yakap.facilityNorm === row.original.normalized);
  const dialog = document.querySelector('#record-drawer');
  dialog.innerHTML = `<div class="drawer-heading"><h2>${escapeHtml(row.name)}</h2>
    <button class="icon-button" data-close-drawer aria-label="Close">×</button></div>
    <p>Class ${escapeHtml(row.classification)} · ${row.enrolled} confirmed enrolled personnel</p>
    <p class="muted">${escapeHtml(row.basis)}</p>${row.original.override
      ? `<p><strong>Overridden.</strong> ${escapeHtml(row.original.override.reason)} · ${escapeHtml(row.original.override.changedAt)}</p>` : ''}
    ${match ? `<div class="actions detail-actions"><button class="button primary" data-action="change-facility"
      data-yakap-id="${escapeHtml(match.yakapId)}">Change classification</button></div>` : ''}
    ${row.original.override?.history?.length ? `<h3>History</h3><ul>${row.original.override.history.map(item =>
      `<li>${escapeHtml(item.previousClass)} → ${escapeHtml(item.newClass)} · ${escapeHtml(item.reason)}
      · ${escapeHtml(item.reviewer || '')}</li>`).join('')}</ul>` : ''}`;
  dialog.showModal();
  dialog.querySelector('[data-close-drawer]').addEventListener('click', () => dialog.close());
}

function facilityChart(facilities) {
  const top = facilities.slice().sort((left, right) => right.count - left.count).slice(0, 10);
  const maximum = Math.max(1, ...top.map(row => row.count));
  return `<section class="card bar-chart" aria-label="Top 10 facilities by confirmed enrolled personnel">
    <div class="bar-chart-heading"><div><h2>Top facilities</h2><p class="muted">Confirmed enrolled personnel</p></div><strong>${top.length}</strong></div>
    <ul class="facility-class-legend" aria-label="Facility class legend"><li><b class="class-badge class-a">Class A</b>PNP</li>
      <li><b class="class-badge class-b">Class B</b>Other</li><li><b class="class-badge class-c">Class C</b>Verify</li></ul>
    <ol class="bar-list">${top.map((row, index) =>
      `<li class="bar-item class-${escapeHtml(row.class.toLowerCase())}"><div class="bar-item-heading">
      <span class="facility-rank" aria-hidden="true">${index + 1}</span><div class="bar-facility-copy">
      <strong>${escapeHtml(row.name || '(Blank facility)')}</strong><b class="class-badge class-${escapeHtml(row.class.toLowerCase())}">Class ${escapeHtml(row.class)}</b></div>
      <span class="bar-value">${row.count.toLocaleString()}</span></div>
      <span class="bar-track"><span style="width:${row.count / maximum * 100}%"></span></span></li>`).join('')}</ol></section>`;
}

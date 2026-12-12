import { filterRows } from './view-model.js';

const virtualRowCount = 35;

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
  })[character]);
}

export function pageHeading(eyebrow, title, action = '') {
  return `<div class="page-heading"><div><span class="eyebrow">${escapeHtml(eyebrow)}</span>
    <h1>${escapeHtml(title)}</h1></div>${action}</div>`;
}

export function emptyModule(icon, title, message, link = '') {
  return `<section class="card empty-state compact-empty"><div class="empty-icon" aria-hidden="true">${icon}</div>
    <h2>${escapeHtml(title)}</h2><p>${escapeHtml(message)}</p>${link}</section>`;
}

export function mountVirtualTable(host, config) {
  if (!host) return;
  const state = { query: '', filters: {}, sort: '', direction: 1, density: 'comfortable', hidden: new Set() };
  config.columns.filter(column => column.hidden).forEach(column => state.hidden.add(column.key));
  const filterControls = (config.filters || []).map(key => {
    const column = config.columns.find(item => item.key === key);
    const values = [...new Set(config.rows.map(row => displayValue(row, column)).filter(Boolean))]
      .sort((left, right) => left.localeCompare(right));
    const wide = ['issueType', 'municipality', 'province', 'reviewedBy', 'subUnit'].includes(key);
    return `<label class="table-filter${wide ? ' table-filter-wide' : ''}"><span>${escapeHtml(column.label)}</span><select data-filter="${escapeHtml(key)}">
      <option value="">All</option>${values.map(value => `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`).join('')}</select></label>`;
  }).join('');
  host.innerHTML = `<div class="table-toolbar"><div class="table-toolbar-primary"><label class="table-search">
    <span class="sr-only">Search ${escapeHtml(config.label)}</span><input type="search" data-table-search
    placeholder="Search ${escapeHtml(config.label)}"></label><div class="table-toolbar-actions">
    <button class="button compact ghost" type="button" data-density>Compact density</button>
    <details class="column-picker"><summary class="button compact ghost">Columns</summary><div class="column-options">
      ${config.columns.map(column => `<label><input type="checkbox" data-column="${escapeHtml(column.key)}"${state.hidden.has(column.key) ? '' : ' checked'}>
      <span>${escapeHtml(column.label)}</span></label>`).join('')}</div></details></div></div>
    <details class="table-filter-panel"${filterControls ? '' : ' hidden'}><summary><span>Filters</span>
      <span class="filter-status" data-filter-status>All records</span></summary><div class="table-filter-grid">${filterControls}
      <button class="button compact ghost reset-filters" type="button" data-reset-filters disabled>Reset filters</button></div></details></div>
    <div class="virtual-table-shell" tabindex="0" aria-label="${escapeHtml(config.label)}"><div class="virtual-table-sizer"></div></div>`;
  const shell = host.querySelector('.virtual-table-shell');
  const filterPanel = host.querySelector('.table-filter-panel');
  const resetFilters = host.querySelector('[data-reset-filters]');
  const mobileFilters = matchMedia('(max-width: 639px)');
  const syncFilterPanel = () => { if (filterControls) filterPanel.open = !mobileFilters.matches; };
  syncFilterPanel();
  mobileFilters.addEventListener('change', syncFilterPanel);
  const updateFilterStatus = () => {
    const active = Object.values(state.filters).filter(Boolean).length;
    host.querySelector('[data-filter-status]').textContent = active
      ? `${active} active ${active === 1 ? 'filter' : 'filters'}`
      : 'All records';
    resetFilters.disabled = !active;
  };
  const rowsForView = () => {
    const filtered = filterRows(config.rows, state.query, state.filters);
    if (!state.sort) return filtered;
    const column = config.columns.find(item => item.key === state.sort);
    return filtered.slice().sort((left, right) => displayValue(left, column).localeCompare(displayValue(right, column),
      undefined, { numeric: true }) * state.direction);
  };
  const render = () => {
    const visibleColumns = config.columns.filter(column => !state.hidden.has(column.key));
    const rows = rowsForView();
    const rowHeight = state.density === 'compact' ? 36 : 44;
    const start = Math.min(Math.max(0, Math.floor(shell.scrollTop / rowHeight) - 4), Math.max(0, rows.length - virtualRowCount));
    const visibleRows = rows.slice(start, start + virtualRowCount);
    const mobileFields = visibleColumns.slice(0, config.mobileColumns || 5);
    host.querySelector('.virtual-table-sizer').innerHTML = `<table class="${state.density === 'compact' ? 'dense' : ''}">
      <caption class="sr-only">${escapeHtml(config.label)}</caption>
      <thead><tr>${visibleColumns.map(column => `<th scope="col" aria-sort="${sortDirection(column.key, state)}">
        <button type="button" data-sort="${escapeHtml(column.key)}">${escapeHtml(column.label)}
        ${state.sort === column.key ? (state.direction === 1 ? '▲' : '▼') : ''}</button></th>`).join('')}</tr></thead>
      <tbody>${spacerRow(start * rowHeight, visibleColumns.length)}${visibleRows.map(row => tableRow(row, visibleColumns, Boolean(config.onSelect))).join('')}
      ${spacerRow(Math.max(0, (rows.length - start - visibleRows.length) * rowHeight), visibleColumns.length)}</tbody></table>
      <div class="mobile-card-list" style="padding-top:${start * rowHeight}px;padding-bottom:${Math.max(0, (rows.length - start - visibleRows.length) * rowHeight)}px">
      ${visibleRows.map(row => mobileCard(row, mobileFields, Boolean(config.onSelect))).join('')}</div>
      ${rows.length ? '' : `<p class="table-empty" role="status">No rows match the current filters.</p>`}
      <p class="table-count" aria-live="polite">${rows.length.toLocaleString()} of ${config.rows.length.toLocaleString()} records</p>`;
    shell.querySelectorAll('[data-sort]').forEach(button => button.addEventListener('click', () => {
      state.direction = state.sort === button.dataset.sort ? state.direction * -1 : 1;
      state.sort = button.dataset.sort;
      render();
    }));
  };
  host.querySelector('[data-table-search]').addEventListener('input', event => {
    state.query = event.target.value; shell.scrollTop = 0; render();
  });
  host.querySelectorAll('[data-filter]').forEach(select => select.addEventListener('change', event => {
    state.filters[event.target.dataset.filter] = event.target.value; shell.scrollTop = 0; updateFilterStatus(); render();
  }));
  resetFilters.addEventListener('click', () => {
    state.filters = {};
    host.querySelectorAll('[data-filter]').forEach(select => { select.value = ''; });
    shell.scrollTop = 0;
    updateFilterStatus();
    render();
  });
  host.querySelector('[data-density]').addEventListener('click', event => {
    state.density = state.density === 'compact' ? 'comfortable' : 'compact';
    event.target.textContent = state.density === 'compact' ? 'Comfortable density' : 'Compact density';
    render();
  });
  host.querySelectorAll('[data-column]').forEach(input => input.addEventListener('change', event => {
    event.target.checked ? state.hidden.delete(event.target.dataset.column) : state.hidden.add(event.target.dataset.column);
    render();
  }));
  shell.addEventListener('scroll', render, { passive: true });
  if (config.onSelect) host.addEventListener('click', event => {
    const target = event.target.closest('[data-table-row]');
    if (target) config.onSelect(config.rows.find(row => String(row._tableId) === target.dataset.tableRow));
  });
  if (config.onSelect) host.addEventListener('keydown', event => {
    if (!['Enter', ' '].includes(event.key)) return;
    const target = event.target.closest('[data-table-row]');
    if (!target) return;
    event.preventDefault();
    config.onSelect(config.rows.find(row => String(row._tableId) === target.dataset.tableRow));
  });
  render();
}

function tableRow(row, columns, selectable) {
  const classes = rowClasses(row);
  const highlight = classes ? ` class="${classes}"` : '';
  const selectableMarkup = selectable ? ` tabindex="0" data-table-row="${escapeHtml(row._tableId)}"` : '';
  return `<tr${highlight}${selectableMarkup}>${columns.map(column => `<td>${escapeHtml(displayValue(row, column))}</td>`).join('')}</tr>`;
}

function mobileCard(row, columns, selectable) {
  const selectableMarkup = selectable ? ` data-table-row="${escapeHtml(row._tableId)}" tabindex="0"` : '';
  return `<article class="record-card ${rowClasses(row)}"${selectableMarkup}>
    ${columns.map(column => `<div><span>${escapeHtml(column.label)}</span><strong>${escapeHtml(displayValue(row, column))}</strong></div>`).join('')}</article>`;
}

function spacerRow(height, columns) {
  return height ? `<tr class="virtual-spacer" style="height:${height}px"><td colspan="${columns}"></td></tr>` : '';
}

function displayValue(row, column) {
  if (!column) return '';
  const value = column.value ? column.value(row) : row[column.key];
  return String(value ?? '');
}

function sortDirection(key, state) {
  if (state.sort !== key) return 'none';
  return state.direction === 1 ? 'ascending' : 'descending';
}

function rowClasses(row) {
  return [
    row.possibleMatches?.length ? 'possible-row' : '',
    row.member === 'VERIFY' || row.fpe === 'VERIFY' ? 'verify-row' : ''
  ].filter(Boolean).join(' ');
}

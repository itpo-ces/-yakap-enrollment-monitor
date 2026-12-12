const moduleIcons = {
  datasets: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  import: '<path d="M12 3v12m0 0 4-4m-4 4-4-4"/><path d="M5 16v4h14v-4"/>',
  summary: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 9h8M8 13h5M8 17h8"/>',
  matched: '<path d="M4 13.5 9 18 20 6"/><path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>',
  'not-in-alpha': '<circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 4h.01"/>',
  'not-in-yakap': '<path d="M12 3a9 9 0 1 0 9 9"/><path d="M12 7v6m0 4h.01"/>',
  dependents: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2"/><circle cx="17" cy="9" r="2"/><path d="M16 14a5 5 0 0 1 5 4v2"/>',
  facilities: '<path d="M4 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16M2 21h20M9 7h4m-2-2v4M9 21v-5h4v5"/>',
  validation: '<path d="m12 3 8 3v6c0 5-3.4 8-8 9-4.6-1-8-4-8-9V6l8-3Z"/><path d="m8 12 2.5 2.5L16 9"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19 13.5a7.8 7.8 0 0 0 0-3l2-1.5-2-3.4-2.4 1a8 8 0 0 0-2.6-1.5L13.5 2h-4L9 5.1a8 8 0 0 0-2.6 1.5L4 5.6 2 9l2 1.5a7.8 7.8 0 0 0 0 3L2 15l2 3.4 2.4-1A8 8 0 0 0 9 18.9L9.5 22h4l.5-3.1a8 8 0 0 0 2.6-1.5l2.4 1 2-3.4-2-1.5Z"/>',
  manual: '<path d="M4 3h11a2 2 0 0 1 2 2v16H6a2 2 0 0 1-2-2V3Z"/><path d="M8 7h5M8 11h5M8 15h3M17 7h3v14h-3"/>'
};
const countedRoutes = new Set(['matched', 'not-in-alpha', 'not-in-yakap', 'dependents', 'validation']);

function iconMarkup(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${moduleIcons[name]}</svg>`;
}

export function shellMarkup() {
  const navItem = ([id, label]) => `<a href="#/${id}" data-route="${id}">
    <span class="nav-icon" aria-hidden="true">${iconMarkup(id)}</span><span class="nav-label">${label}</span>
    ${countedRoutes.has(id) ? '<span class="nav-count" data-count>—</span>' : ''}</a>`;
  const navigation = `<span class="nav-section-label">Overview</span>
    ${routes.slice(0, 3).map(navItem).join('')}
    <span class="nav-section-label">Analysis</span>
    ${routes.slice(3, 9).map(navItem).join('')}
    <span class="nav-section-label">Manage</span>
    ${routes.slice(9).map(navItem).join('')}`;
  return `<a class="skip-link" href="#main-content">Skip to content</a>
    <div class="app-shell">
      <aside class="sidebar" id="sidebar"><a href="#/summary" class="brand">
        <span class="brand-mark" aria-hidden="true">Y</span><span class="brand-copy">
          <strong>YAKAP</strong><small>Enrollment Monitor</small></span></a>
        <nav aria-label="Main navigation">${navigation}</nav></aside>
      <div class="workspace"><header class="topbar">
        <button class="icon-button menu-button" id="menu-button" aria-label="Collapse sidebar"
          aria-controls="sidebar" aria-expanded="true"><span aria-hidden="true">☰</span></button>
        <div class="page-context"><span class="topbar-page-icon" id="topbar-page-icon" aria-hidden="true">${iconMarkup('summary')}</span>
          <span><strong id="current-page-title">Dashboard</strong><small id="current-page-unit">Local workspace</small></span></div>
        <label class="dataset-switcher"><span class="sr-only">Active dataset</span>
          <select id="dataset-switcher"><option value="">No dataset selected</option></select></label>
        <button class="button compact ghost" data-new-dataset>New dataset</button>
        <span class="sync-status"><span class="status-dot"></span>No pending data</span>
        <button class="button compact primary refresh-button" id="refresh-report"><span aria-hidden="true">↻</span> Refresh</button>
        <button class="button compact auto-refresh-button" id="auto-refresh-toggle">Auto-refresh: On</button>
        <label class="theme-control"><span class="sr-only">Theme</span><select id="theme-select">
          <option value="auto">Auto</option><option value="light">Light</option><option value="dark">Dark</option>
        </select></label>
      </header>
      <main id="main-content" tabindex="-1"></main>
      <nav class="bottom-nav" aria-label="Quick navigation">
        <a href="#/summary"><span>${iconMarkup('summary')}</span>Summary</a><a href="#/matched"><span>${iconMarkup('matched')}</span>Matched</a>
        <a href="#/not-in-alpha"><span>${iconMarkup('not-in-alpha')}</span>Review</a><a href="#/datasets"><span>${iconMarkup('datasets')}</span>More</a>
      </nav></div>
    </div>
    <dialog id="dataset-dialog" aria-label="Dataset actions"></dialog>
    <dialog id="refresh-dialog" aria-label="Refresh report"></dialog><div id="announcer" class="sr-only" aria-live="polite"></div>
    <div id="notices" class="notices"></div>`;
}

export function placeholderPage(route, dataset) {
  const title = routes.find(([id]) => id === route)?.[1] || 'Import';
  if (!dataset) {
    return `<section class="empty-state"><div class="empty-icon">↑</div><h1>${title}</h1>
      <p>Create a dataset before importing or reviewing personnel data.</p>
      <button class="button primary" data-new-dataset>Create your first dataset</button></section>`;
  }
  if (route === 'import') {
    return `<div class="page-heading"><div><span class="eyebrow">${formatPeriod(dataset.periodDate).short}</span>
      <h1>Import</h1></div></div><section class="card empty-state compact-empty">
      <h2>${escapeTitle(dataset.unit)} is ready</h2><p>Import tools will be added in the next build phase.</p></section>`;
  }
  return `<div class="page-heading"><div><span class="eyebrow">${formatPeriod(dataset.periodDate).short}</span>
    <h1>${title}</h1></div></div><section class="card empty-state compact-empty"><h2>Module foundation ready</h2>
      <p>This workspace is ready for the module implementation in later phases.</p></section>`;
}

function escapeTitle(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
  })[character]);
}

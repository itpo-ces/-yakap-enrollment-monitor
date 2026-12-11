const moduleIcons = {
  datasets: '▦', import: '↑', summary: '◫', matched: '✓', 'not-in-alpha': '!', 'not-in-yakap': '?',
  dependents: '◇', facilities: '+', validation: '▣', settings: '⚙'
};
const countedRoutes = new Set(['matched', 'not-in-alpha', 'not-in-yakap', 'dependents', 'validation']);

export function shellMarkup() {
  const navigation = routes.map(([id, label]) => `<a href="#/${id}" data-route="${id}">
    <span class="nav-icon" aria-hidden="true">${moduleIcons[id]}</span><span>${label}</span>
    ${countedRoutes.has(id) ? '<span class="nav-count" data-count>—</span>' : ''}</a>`).join('');
  return `<a class="skip-link" href="#main-content">Skip to content</a>
    <div class="app-shell">
      <aside class="sidebar" id="sidebar"><a href="#/summary" class="brand">
        <span class="brand-mark" aria-hidden="true">Y</span><span>YAKAP Monitor</span></a>
        <nav aria-label="Main navigation">${navigation}</nav></aside>
      <div class="workspace"><header class="topbar">
        <button class="icon-button menu-button" id="menu-button" aria-label="Open navigation"
          aria-controls="sidebar" aria-expanded="false">☰</button>
        <label class="dataset-switcher"><span class="sr-only">Active dataset</span>
          <input id="dataset-search" type="search" placeholder="Search datasets" aria-label="Search datasets" hidden>
          <select id="dataset-switcher"><option value="">No dataset selected</option></select></label>
        <button class="button compact" data-new-dataset>New dataset</button>
        <button class="button compact ghost" id="refresh-report">Refresh data</button>
        <button class="button compact ghost" id="auto-refresh-toggle">Auto-refresh: On</button>
        <span class="sync-status"><span class="status-dot"></span>No pending data</span>
        <label class="theme-control"><span class="sr-only">Theme</span><select id="theme-select">
          <option value="auto">Auto</option><option value="light">Light</option><option value="dark">Dark</option>
        </select></label>
      </header>
      <main id="main-content" tabindex="-1"></main>
      <nav class="bottom-nav" aria-label="Quick navigation">
        <a href="#/summary"><span>◫</span>Summary</a><a href="#/matched"><span>✓</span>Matched</a>
        <a href="#/not-in-alpha"><span>!</span>Review</a><a href="#/datasets"><span>▦</span>More</a>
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

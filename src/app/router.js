export const routes = [
  { path: '/datasets', label: 'Datasets', icon: 'layers' },
  { path: '/import', label: 'Import', icon: 'upload' },
  { path: '/summary', label: 'Enrollment Summary Report', icon: 'gauge' },
  { path: '/matched', label: 'Matched PNP Personnel', icon: 'users' },
  { path: '/not-in-alpha', label: 'Not Found in PNP Alpha List', icon: 'person' },
  { path: '/not-in-yakap', label: 'Not Found in YAKAP Registration', icon: 'file' },
  { path: '/dependents', label: 'Dependents', icon: 'users' },
  { path: '/facilities', label: 'Facility Breakdown', icon: 'facility' },
  { path: '/validation', label: 'Data Validation', icon: 'shield' },
  { path: '/settings', label: 'Settings', icon: 'settings' }
];

export function resolveRoute(hash) {
  const path = (hash || '').replace(/^#/, '').split('?')[0] || '/import';
  return routes.find(route => route.path === path) || routes.find(route => route.path === '/import');
}

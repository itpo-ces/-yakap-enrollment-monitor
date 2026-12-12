export const routes = [
  ['datasets', 'Datasets'],
  ['import', 'Import'],
  ['summary', 'Enrollment Summary Report'],
  ['matched', 'Matched PNP Personnel'],
  ['not-in-alpha', 'Not Found in PNP Alpha List'],
  ['not-in-yakap', 'Not Found in YAKAP Registration'],
  ['dependents', 'Dependents'],
  ['facilities', 'Facility Breakdown'],
  ['validation', 'Data Validation'],
  ['settings', 'Settings'],
  ['manual', 'User Manual']
];

export function parseRoute(hash) {
  const route = String(hash || '').replace(/^#\//, '').split('/')[0];
  return routes.some(([id]) => id === route) ? route : 'import';
}

export function parseManualSection(hash) {
  const match = String(hash || '').match(/^#\/manual\/([^/?]+)/);
  return match ? decodeURIComponent(match[1]) : '';
}

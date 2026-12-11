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
  ['settings', 'Settings']
];

export function parseRoute(hash) {
  const route = String(hash || '').replace(/^#\//, '');
  return routes.some(([id]) => id === route) ? route : 'import';
}

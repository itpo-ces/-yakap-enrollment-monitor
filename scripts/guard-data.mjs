// Fails if any data file is tracked by git. Use in CI and as a pre-commit hook.
import { execSync } from 'node:child_process';
const bad = execSync('git ls-files', { encoding: 'utf8' }).split('\n')
  .filter(f => /\.(xlsx|xls|csv)$/i.test(f) || /backup.*\.json$/i.test(f) || f.startsWith('local-data/') && !f.endsWith('.gitkeep'));
if (bad.length) { console.error('DATA FILES TRACKED:\n' + bad.join('\n')); process.exit(1); }
console.log('guard:data ok');

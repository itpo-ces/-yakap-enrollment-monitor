import { downloadCsv, downloadWorkbook, exportAvailable } from './export.js';

export function initExports(database, route, dataset, model, data) {
  const available = exportAvailable(model);
  document.querySelector('#main-content').insertAdjacentHTML('afterbegin',
    `<section class="export-bar"><span>${available ? 'Exports reflect the latest valid snapshot.' :
      'Exports are locked until the report is Valid and has no pending changes.'}</span>
    <button class="button compact secondary" id="export-csv"${available ? '' : ' disabled'}>Export CSV</button>
    <button class="button compact" id="export-xlsx"${available ? '' : ' disabled'}>Export full workbook</button>
    <span class="form-error" id="export-error"></span></section>`);
  document.querySelector('#export-csv').addEventListener('click', () => {
    try { downloadCsv(route, model); } catch (error) { showError(error); }
  });
  document.querySelector('#export-xlsx').addEventListener('click', async () => {
    const button = document.querySelector('#export-xlsx');
    button.disabled = true;
    try { await downloadWorkbook(database, dataset, data); } catch (error) { showError(error); }
    finally { button.disabled = false; }
  });
}

function showError(error) {
  document.querySelector('#export-error').textContent = error instanceof Error ? error.message : 'Export failed.';
}

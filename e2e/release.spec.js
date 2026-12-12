import { expect, test } from '@playwright/test';
import ExcelJS from 'exceljs';

async function workbookBytes(kind) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Synthetic');
  if (kind === 'alpha') {
    sheet.addRows([
      ['Rank', 'Last Name', 'First Name', 'Middle Name', 'Badge Number', 'PSTATUS', 'Sub Unit'],
      ['PO1', 'SAMPLE', 'SYNTHETIC', '', '000001', 'Active', 'TEST UNIT']
    ]);
  } else {
    sheet.addRows([
      ['Last Name', 'First Name', 'Middle Name', 'Member PIN', 'YAKAP Member', 'YAKAP Facility Name', 'With FPE', 'Badge Number'],
      ['SAMPLE', 'SYNTHETIC', '', '00000000001', 'Yes', 'TEST PNP CLINIC', 'Yes', '000001']
    ]);
  }
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

test('synthetic import, mobile navigation, privacy, and offline release flow', async ({ page, context }) => {
  const errors = [];
  const requests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => requests.push({ method: request.method(), url: request.url() }));

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'No datasets yet' })).toBeVisible();
  await page.getByRole('button', { name: 'I understand' }).click();
  await page.getByRole('button', { name: 'Create dataset' }).click();
  await page.getByLabel('Unit name').fill('Synthetic Unit');
  await page.getByLabel('Period').fill('2026-12-11');
  await page.getByLabel('Prescribed strength').fill('1');
  await page.getByRole('dialog').getByRole('button', { name: 'Create dataset' }).click();

  await page.getByRole('link', { name: 'Import', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Import' })).toBeVisible();
  await page.locator('#alpha-file').setInputFiles({
    name: 'alpha-synthetic.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: await workbookBytes('alpha')
  });
  await page.locator('#yakap-file').setInputFiles({
    name: 'yakap-synthetic.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: await workbookBytes('yakap')
  });
  await expect(page.getByRole('button', { name: 'Process' })).toBeEnabled();
  await page.getByRole('button', { name: 'Process' }).click();
  await expect(page.locator('#process-title')).toHaveText('Import complete · reconciliation passed');

  await page.getByRole('link', { name: 'Enrollment Summary Report', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Valid' })).toContainText('Last refreshed');
  await expect(page.locator('#main-content')).toBeFocused();

  for (const width of [320, 360, 639]) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect(page.locator('#print-summary')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.summary-layout .table-scroll')).toBeVisible();
  }
  await page.setViewportSize({ width: 360, height: 800 });
  const menu = page.locator('#menu-button');
  await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(menu).toHaveAttribute('aria-expanded', 'false');

  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Enrollment Summary Report' })).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Enrollment Summary Report' })).toBeVisible();

  expect(errors).toEqual([]);
  expect(requests.filter(request => request.method !== 'GET')).toEqual([]);
  expect(requests.every(request => new URL(request.url).origin === 'http://127.0.0.1:4173')).toBe(true);
});

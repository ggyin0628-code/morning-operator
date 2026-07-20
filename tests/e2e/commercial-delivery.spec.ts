import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('老師驗收流程維持授權閘門與 Demo 不執行', async ({ page }) => {
  const externalRequests: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.hostname !== '127.0.0.1') externalRequests.push(request.url());
  });

  await page.goto('/');
  await expect(page.getByText('DEMO 模式', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /執行生產異常分析/ }).click();
  await expect(page.getByRole('status')).toContainText('請先完成全部四項資料授權確認');

  for (const label of [
    '我確認有權使用及分析本次上傳資料。',
    '資料不包含未經授權的客戶、員工或供應商個資。',
    '我了解本系統為 Demo，不會修改 MES、SAP 或正式生產資料。',
    '我了解分析結果是管理建議，不是自動生產指令。',
  ]) await page.getByRole('checkbox', { name: label }).check();

  await page.getByRole('button', { name: /執行生產異常分析/ }).click();
  await expect(page.getByRole('status')).toContainText('分析完成：24 筆有效工單');
  await expect(page.getByText('已授權').first()).toBeVisible();
  await expect(page.getByRole('heading', { name: '今日優先處理清單' })).toBeVisible();
  await expect(page.getByRole('button', { name: /下載每日報告/ })).toBeEnabled();

  const reportDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /下載每日報告/ }).click();
  const report = await reportDownload;
  expect(report.suggestedFilename()).toMatch(/^CNC_早安廠長_每日報告_\d{4}-\d{2}-\d{2}\.html$/);
  expect(await readFile((await report.path())!, 'utf8')).toContain('每日生產異常報告');

  const anomalyDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /匯出異常工單 CSV/ }).click();
  const anomalies = await anomalyDownload;
  expect(anomalies.suggestedFilename()).toBe('CNC_早安廠長_異常工單.csv');
  expect(await readFile((await anomalies.path())!, 'utf8')).toContain('Demo執行狀態');

  await page.evaluate(() => {
    window.print = () => { document.documentElement.dataset.printCalled = 'true'; };
  });
  await page.getByRole('button', { name: /列印每日報告/ }).click();
  await expect(page.locator('html')).toHaveAttribute('data-print-called', 'true');

  await page.getByLabel('核准狀態').selectOption('已核准');
  await expect(page.getByText('核准狀態只供 Demo 稽核展示')).toBeVisible();
  await expect(page.locator('.blocked-actions b').first()).toHaveText('Demo 不執行');
  await expect(page.getByText('以上為商業模式示意，並非正式報價或獲利保證。').first()).toBeVisible();

  await page.getByRole('button', { name: /清除並恢復初始狀態/ }).click();
  await expect(page.getByRole('status')).toContainText('已從目前頁面清除');
  await expect(page.getByRole('button', { name: /下載每日報告/ })).toBeDisabled();
  expect(externalRequests).toEqual([]);
});

test('CSV／XLSX 範本與錯誤報告都可下載', async ({ page }) => {
  await page.goto('/');

  for (const name of ['Excel Demo 範本', 'CSV Demo 範本']) {
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(name.startsWith('Excel') ? /\.xlsx$/ : /\.csv$/);
  }

  for (const checkbox of await page.getByRole('checkbox').all()) await checkbox.check();
  const invalidCsv = [
    '工單號碼,品號,品名,訂單數量,已完成數量,預計開始日,預計完成日,目前製程,下一製程,缺料狀態,成套狀態,機台編號,庫存金額,客戶交期',
    'BAD-DEMO,P-1,Demo 錯誤零件,10,20,2026-07-15,2026-07-20,車削,研磨,正常,已成套,MC-1,1000,2026-07-22',
  ].join('\n');
  await page.locator('input[type="file"]').setInputFiles({ name: 'Demo-錯誤資料.csv', mimeType: 'text/csv', buffer: Buffer.from(invalidCsv) });
  await expect(page.getByText('錯誤資料列與原因')).toBeVisible();
  const errorDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /下載錯誤報告/ }).click();
  const errors = await errorDownload;
  expect(await readFile((await errors.path())!, 'utf8')).toContain('已完成數量不可大於訂單數量');
});

test('Demo 評估表單只在本機顯示成功訊息', async ({ page }) => {
  await page.goto('/#plans');
  const form = page.locator('.evaluation-panel form');
  for (const select of await form.locator('select').all()) await select.selectOption({ index: 1 });
  await form.getByRole('button', { name: '送出 Demo 評估' }).click();
  await expect(page.getByText('Demo 評估已在本機完成')).toBeVisible();
  await expect(page.getByText('沒有資料傳送到外部服務，也不會有人主動聯絡。')).toBeVisible();
});

for (const viewport of [{ width: 375, height: 812 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }]) {
  test(`${viewport.width}px 畫面沒有頁面層級水平溢出`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    const dimensions = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth);
    await expect(page.getByRole('button', { name: /開始老師驗收/ })).toBeVisible();
  });
}

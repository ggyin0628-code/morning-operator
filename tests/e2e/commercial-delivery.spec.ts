import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import * as XLSX from 'xlsx';
import { requiredHeaders } from '../../src/manufacturing_ops/types';
import { uploadLimits } from '../../src/manufacturing_ops/uploadLimits';

const authorizationLabels = [
  '我確認有權使用及分析本次上傳資料。',
  '資料不包含未經授權的客戶、員工或供應商個資。',
  '我了解本系統為範例工具，不會修改 MES、SAP 或正式生產資料。',
  '我了解分析結果是管理建議，不是自動生產指令。',
];

const validValues = (id: string) => [id, 'P-E2E', '安全測試零件', 10, 1, '2026-07-15', '2026-07-20', '車削', '研磨', '正常', '已成套', 'MC-E2E', 1000, '2026-07-22'];
const validCsv = (count = 1) => [
  requiredHeaders.join(','),
  ...Array.from({ length: count }, (_, index) => validValues(`E2E-SEC-${index + 1}`).join(',')),
].join('\n');
const xlsxBuffer = (sheetCount = 1) => {
  const workbook = XLSX.utils.book_new();
  for (let index = 0; index < sheetCount; index += 1) {
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([[...requiredHeaders], validValues(`E2E-XLSX-${index + 1}`)]), `工單${index + 1}`);
  }
  return Buffer.from(XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }));
};

test('公開首頁只呈現一般 CNC 工廠使用語氣', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: '快速體驗' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '快速體驗' })).toBeVisible();
  await expect(page.getByRole('button', { name: '載入範例資料開始體驗' })).toBeVisible();
  const body = await page.locator('body').innerText();
  for (const forbidden of ['老師', '作業', '批改', '第二輪', '驗收用', '商用交付測試', '送出 Demo 評估']) {
    expect(body).not.toContain(forbidden);
  }
});

test('範例資料可免正式授權完成分析、報告與重設', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('hero-status')).toHaveText('尚未載入資料');
  await page.getByRole('button', { name: '載入範例資料開始體驗' }).click();
  await expect(page.getByRole('status')).toContainText('24 筆範例工單已載入，可開始分析。');
  await expect(page.getByTestId('hero-status')).toHaveText('範例資料已就緒');
  await expect(page.getByTestId('authorization-status')).toHaveText('範例資料免正式授權');
  await expect(page.getByTestId('authorization-time')).toHaveText('—');
  await expect(page.getByRole('checkbox').first()).toBeDisabled();

  await page.getByRole('button', { name: /執行生產異常分析/ }).click();
  await expect(page.getByRole('status')).toContainText('分析完成：24 筆有效工單');
  await expect(page.getByTestId('hero-status')).toHaveText('今日分析已完成');
  await expect(page.getByRole('heading', { name: '今日優先處理清單' })).toBeVisible();

  const [report] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: '下載每日報告' }).click(),
  ]);
  expect(report.suggestedFilename()).toMatch(/\.html$/i);
  const reportContent = await readFile((await report.path())!, 'utf8');
  expect(reportContent).toContain('範例資料免正式授權');
  expect(reportContent).toContain('範例模式不執行');

  const [anomalies] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: '匯出異常工單 CSV' }).click(),
  ]);
  expect(anomalies.suggestedFilename()).toMatch(/\.csv$/i);
  expect(await readFile((await anomalies.path())!, 'utf8')).toContain('範例模式執行狀態');

  await page.evaluate(() => { window.print = () => { document.documentElement.dataset.printCalled = 'true'; }; });
  await page.getByRole('button', { name: /列印每日報告/ }).click();
  await expect(page.locator('html')).toHaveAttribute('data-print-called', 'true');

  await page.getByLabel('核准狀態').selectOption('已核准');
  await expect(page.getByText('核准狀態只供範例流程檢視')).toBeVisible();
  await expect(page.getByTestId('blocked-action-status').first()).toHaveText('範例模式不執行');

  await page.getByRole('button', { name: /清除並恢復初始狀態/ }).click();
  await expect(page.getByRole('status')).toContainText('已從目前頁面清除');
  await expect(page.getByTestId('hero-status')).toHaveText('尚未載入資料');
  await expect(page.getByRole('button', { name: '下載每日報告' })).toBeDisabled();
});

test('上傳 CSV 可預覽但未授權不能分析，完成四項後可分析', async ({ page }) => {
  await page.goto('/');
  const csv = [
    '工單號碼,品號,品名,訂單數量,已完成數量,預計開始日,預計完成日,目前製程,下一製程,缺料狀態,成套狀態,機台編號,庫存金額,客戶交期',
    'MO-UPLOAD-01,P-1,上傳測試工件,10,4,2026-07-19,2026-07-25,車削,研磨,正常,已成套,MC-01,1000,2026-07-27',
  ].join('\n');
  await page.getByTestId('work-order-file-input').setInputFiles({ name: '上傳工單.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await expect(page.getByRole('status')).toContainText('檔案已完成預覽，完成資料授權後即可分析。');
  await expect(page.getByTestId('hero-status')).toHaveText('待資料授權');
  await expect(page.getByRole('cell', { name: 'MO-UPLOAD-01' })).toBeVisible();

  await page.getByRole('button', { name: /執行生產異常分析/ }).click();
  await expect(page.getByRole('status')).toContainText('請先完成全部四項資料授權確認');
  for (const label of authorizationLabels) await page.getByRole('checkbox', { name: label }).check();
  await page.getByRole('button', { name: /執行生產異常分析/ }).click();
  await expect(page.getByRole('status')).toContainText('分析完成：1 筆有效工單');
  await expect(page.getByTestId('authorization-status')).toHaveText('已授權');
  await expect(page.getByTestId('authorization-time')).not.toHaveText('—');
});

test('超過 5 MiB 的檔案在讀取前拒絕且可恢復上傳正常 CSV', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  await page.getByTestId('work-order-file-input').setInputFiles({
    name: 'too-large.csv', mimeType: 'text/csv', buffer: Buffer.alloc(uploadLimits.maxFileBytes + 1, 0x61),
  });
  await expect(page.getByRole('status')).toContainText('檔案超過 5 MiB 上限');
  await expect(page.getByTestId('data-preview').getByRole('table')).toHaveCount(0);
  await expect(page.getByRole('button', { name: '下載每日報告' })).toBeDisabled();
  await page.getByRole('button', { name: '執行生產異常分析' }).click();
  await expect(page.getByRole('status')).toContainText('目前沒有可分析的有效資料');

  await page.getByTestId('work-order-file-input').setInputFiles({ name: 'recovery.csv', mimeType: 'text/csv', buffer: Buffer.from(validCsv()) });
  await expect(page.getByRole('cell', { name: 'E2E-SEC-1' })).toBeVisible();
  const dimensions = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }));
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth);
});

for (const extension of ['xls', 'xlsm'] as const) {
  test(`拒絕 .${extension} 且不建立預覽`, async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('work-order-file-input').setInputFiles({ name: `unsafe.${extension}`, mimeType: 'application/octet-stream', buffer: Buffer.from('not-supported') });
    await expect(page.getByRole('status')).toContainText('不支援 XLS、XLSM 或 XLSB 格式');
    await expect(page.getByTestId('data-preview').getByRole('table')).toHaveCount(0);
    await expect(page.getByTestId('authorization-status')).toHaveText('未適用');
  });
}

test('正常 XLSX 可預覽並在完成授權後分析', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('work-order-file-input').setInputFiles({
    name: 'normal.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: xlsxBuffer(),
  });
  await expect(page.getByRole('cell', { name: 'E2E-XLSX-1' })).toBeVisible();
  await expect(page.getByTestId('hero-status')).toHaveText('待資料授權');
  for (const label of authorizationLabels) await page.getByRole('checkbox', { name: label }).check();
  await page.getByRole('button', { name: '執行生產異常分析' }).click();
  await expect(page.getByRole('status')).toContainText('分析完成：1 筆有效工單');
  await expect(page.getByTestId('authorization-status')).toHaveText('已授權');
});

test('多工作表 XLSX 被拒絕並顯示工作表數量', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('work-order-file-input').setInputFiles({
    name: 'two-sheets.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: xlsxBuffer(2),
  });
  await expect(page.getByRole('status')).toContainText('工作簿共有 2 張工作表，只允許 1 張');
  await expect(page.getByTestId('data-preview').getByRole('table')).toHaveCount(0);
});

test('5,001 筆 CSV 被拒絕且不能分析', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('work-order-file-input').setInputFiles({ name: '5001.csv', mimeType: 'text/csv', buffer: Buffer.from(validCsv(uploadLimits.maxRows + 1)) });
  await expect(page.getByRole('status')).toContainText('超過 5,000 筆上限');
  await expect(page.getByTestId('data-preview').getByRole('table')).toHaveCount(0);
  await expect(page.getByRole('button', { name: '下載每日報告' })).toBeDisabled();
});

test('CSV／XLSX 範本與錯誤報告可下載，XLSX 範本可重新匯入', async ({ page }) => {
  await page.goto('/');

  const [xlsxDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Excel 範例範本' }).click(),
  ]);
  expect(xlsxDownload.suggestedFilename()).toMatch(/\.xlsx$/i);

  const [csvDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'CSV 範例範本' }).click(),
  ]);
  expect(csvDownload.suggestedFilename()).toMatch(/\.csv$/i);

  const xlsxBuffer = await readFile((await xlsxDownload.path())!);
  await page.getByTestId('work-order-file-input').setInputFiles({ name: '範例工單.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: xlsxBuffer });
  await expect(page.getByRole('status')).toContainText('共 24 筆，成功 24 筆，失敗 0 筆');
  await expect(page.getByTestId('hero-status')).toHaveText('待資料授權');
  await expect(page.getByRole('button', { name: '下載錯誤報告' })).toHaveCount(0);

  const invalidCsv = [
    '工單號碼,品號,品名,訂單數量,已完成數量,預計開始日,預計完成日,目前製程,下一製程,缺料狀態,成套狀態,機台編號,庫存金額,客戶交期',
    'BAD-SAMPLE,P-1,錯誤零件,10,20,2026-07-15,2026-07-20,車削,研磨,正常,已成套,MC-1,1000,2026-07-22',
  ].join('\n');
  await page.getByTestId('work-order-file-input').setInputFiles({ name: '錯誤資料.csv', mimeType: 'text/csv', buffer: Buffer.from(invalidCsv) });
  await expect(page.getByText('錯誤資料列與原因')).toBeVisible();
  const [errors] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: '下載錯誤報告' }).click(),
  ]);
  expect(errors.suggestedFilename()).toMatch(/\.csv$/i);
  expect(await readFile((await errors.path())!, 'utf8')).toContain('已完成數量不可大於訂單數量');
});

test('導入需求評估產生完整建議且不傳送資料', async ({ page }) => {
  await page.goto('/#plans');
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  const form = page.locator('.evaluation-panel form');
  await form.getByLabel('產業類型').selectOption('CNC 加工');
  await form.getByLabel('每日工單數量區間').selectOption('201–500');
  await form.getByLabel('使用的資料來源').selectOption('Excel／CSV');
  await form.getByLabel('最大問題').selectOption('缺料／成套');
  await form.getByLabel('預計使用人數').selectOption('21–50');
  await form.getByRole('button', { name: '產生導入建議' }).click();
  const result = page.getByRole('status').filter({ hasText: '導入建議已產生' });
  await expect(result).toContainText('專業版');
  await expect(result).toContainText('工單規模摘要');
  await expect(result).toContainText('資料來源摘要');
  await expect(result).toContainText('核心問題');
  await expect(result).toContainText('建議第一階段導入方式');
  await expect(result).toContainText('未傳送或儲存任何資料');
  expect(requests).toEqual([]);
});

test('效益試算顯示 NT$、千分位、每月與非保證聲明', async ({ page }) => {
  await page.goto('/#benefit-calculator');
  const row = page.getByText('每月預估時間成本差異').locator('..');
  await expect(row).toContainText(/NT\$[\d,]+～NT\$[\d,]+／月/);
  await expect(page.getByText('此結果為初步試算，不代表實際節省或收益。實際成效需依試運轉資料重新驗證。')).toBeVisible();
});

for (const viewport of [{ width: 375, height: 812 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }]) {
  test(`${viewport.width}px 畫面沒有頁面層級水平溢出`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    const dimensions = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth);
    await expect(page.getByRole('button', { name: '載入範例資料開始體驗' })).toBeVisible();
  });
}

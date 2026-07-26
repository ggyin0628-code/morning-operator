import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { demoWorkOrders } from './demoData';
import { parseWorkOrderFile, parseWorkOrderFileDetailed } from './fileParser';
import { requiredHeaders } from './types';

const csvFile = (name: string, content: string) => ({
  name, size: new TextEncoder().encode(content).byteLength, type: 'text/csv', text: async () => content,
} as File);

const xlsxFile = (name: string, content: ArrayBuffer) => ({
  name, size: content.byteLength, type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', arrayBuffer: async () => content,
} as File);

describe('manufacturing_ops 檔案匯入', () => {
  it('正確解析 UTF-8 繁體中文 CSV 欄位', async () => {
    const csv = [
      '工單號碼,品號,品名,訂單數量,已完成數量,預計開始日,預計完成日,目前製程,下一製程,缺料狀態,成套狀態,機台編號,庫存金額,客戶交期',
      'QA-001,QA-PART,繁中測試零件,10,3,2026-07-15,2026-07-16,CNC 車削,研磨,缺料：測試鋼材,未成套,MC-QA,1200000,2026-07-20',
    ].join('\n');
    const file = csvFile('繁中工單.csv', csv);

    const rows = await parseWorkOrderFile(file);

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ 工單號碼: 'QA-001', 品名: '繁中測試零件', 訂單數量: 10, 庫存金額: 1_200_000 });
  });

  it('CSV 範例範本可重新匯入', async () => {
    const sheet = XLSX.utils.json_to_sheet(demoWorkOrders, { header: [...requiredHeaders] });
    const csv = XLSX.utils.sheet_to_csv(sheet);
    const file = csvFile('demo.csv', csv);
    const rows = await parseWorkOrderFile(file);
    expect(rows).toHaveLength(24);
    expect(rows[0].工單號碼).toBe('MO-260701');
  });

  it('XLSX 範例範本可重新匯入', async () => {
    const sheet = XLSX.utils.json_to_sheet(demoWorkOrders, { header: [...requiredHeaders] });
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, '範例工單');
    const buffer = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' });
    const file = xlsxFile('demo.xlsx', buffer);
    const rows = await parseWorkOrderFile(file);
    expect(rows).toHaveLength(24);
    expect(rows[1].品名).toBe('伺服馬達法蘭');
  });

  it('逐列回報錯誤並保留有效資料', async () => {
    const csv = [
      '工單號碼,品號,品名,訂單數量,已完成數量,預計開始日,預計完成日,目前製程,下一製程,缺料狀態,成套狀態,機台編號,庫存金額,客戶交期',
      'OK-001,P-1,有效零件,10,5,2026-07-15,2026-07-20,車削,研磨,正常,已成套,MC-1,1000,2026-07-22',
      'BAD-001,P-2,錯誤零件,10,20,2026-07-15,2026-07-20,車削,研磨,正常,已成套,MC-2,1000,2026-07-22',
    ].join('\n');
    const result = await parseWorkOrderFileDetailed(csvFile('mixed.csv', csv));
    expect(result.validRows).toHaveLength(1);
    expect(result.errors).toEqual([{ row: 3, orderId: 'BAD-001', reason: '已完成數量不可大於訂單數量。' }]);
  });

  it('接受 CSV BOM、欄名前後空白並正規化狀態同義字', async () => {
    const csv = [
      '\ufeff工單號碼 , 品號,品名,訂單數量,已完成數量,預計開始日,預計完成日,目前製程,下一製程,缺料狀態,成套狀態,機台編號,庫存金額,客戶交期',
      ' BOM-001 , P-BOM , 範例狀態零件 ,10,3,2026/07/15,2026/07/20, 車削 , 研磨 , NORMAL , ready , MC-BOM , 1000 ,2026/07/22',
    ].join('\n');
    const rows = await parseWorkOrderFile(csvFile('bom.csv', csv));
    expect(rows[0]).toMatchObject({ 工單號碼: 'BOM-001', 品號: 'P-BOM', 缺料狀態: '正常', 成套狀態: '已成套', 預計開始日: '2026-07-15' });
  });

  it('攔截重複工單並保留第一筆有效資料', async () => {
    const row = 'DUP-001,P-1,範例重複零件,10,2,2026-07-15,2026-07-20,車削,研磨,正常,已成套,MC-1,1000,2026-07-22';
    const csv = [[...requiredHeaders].join(','), row, row].join('\n');
    const result = await parseWorkOrderFileDetailed(csvFile('duplicate.csv', csv));
    expect(result.validRows).toHaveLength(1);
    expect(result.errors[0]).toMatchObject({ row: 3, orderId: 'DUP-001' });
    expect(result.errors[0].reason).toContain('重複');
  });

  it('正確解析 Excel serial date 並攔截不存在的日曆日期', async () => {
    const serial = 46_000;
    const parsed = XLSX.SSF.parse_date_code(serial)!;
    const valid = [[...requiredHeaders], ['SERIAL-001', 'P-S', '範例日期零件', 10, 1, serial, serial, '車削', '研磨', '正常', '已成套', 'MC-S', 1000, serial]];
    const sheet = XLSX.utils.aoa_to_sheet(valid);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, '範例');
    const buffer = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' });
    const rows = await parseWorkOrderFile(xlsxFile('serial.xlsx', buffer));
    expect(rows[0].預計開始日).toBe(`${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`);

    const invalidCsv = [[...requiredHeaders].join(','), 'DATE-001,P-D,範例無效日期,10,1,2026-02-30,2026-07-20,車削,研磨,正常,已成套,MC-D,1000,2026-07-22'].join('\n');
    const invalid = await parseWorkOrderFileDetailed(csvFile('invalid-date.csv', invalidCsv));
    expect(invalid.errors[0].reason).toContain('無法辨識日期');
  });

  it('不執行且拒絕 XLSX 公式儲存格', async () => {
    const data = [[...requiredHeaders], ['FORMULA-001', 'P-F', '範例公式零件', 10, 1, '2026-07-15', '2026-07-20', '車削', '研磨', '正常', '已成套', 'MC-F', 1000, '2026-07-22']];
    const sheet = XLSX.utils.aoa_to_sheet(data);
    sheet.D2 = { t: 'n', f: '5+5', v: 10 };
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, '範例');
    const buffer = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' });
    await expect(parseWorkOrderFileDetailed(xlsxFile('formula.xlsx', buffer))).rejects.toThrow('不接受公式儲存格');
  });
});

import { describe, expect, it } from 'vitest';
import { parseWorkOrderFile } from './fileParser';

describe('manufacturing_ops 檔案匯入', () => {
  it('正確解析 UTF-8 繁體中文 CSV 欄位', async () => {
    const csv = [
      '工單號碼,品號,品名,訂單數量,已完成數量,預計開始日,預計完成日,目前製程,下一製程,缺料狀態,成套狀態,機台編號,庫存金額,客戶交期',
      'QA-001,QA-PART,繁中測試零件,10,3,2026-07-15,2026-07-16,CNC 車削,研磨,缺料：測試鋼材,未成套,MC-QA,1200000,2026-07-20',
    ].join('\n');
    const file = {
      name: '繁中工單.csv',
      text: async () => csv,
    } as File;

    const rows = await parseWorkOrderFile(file);

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ 工單號碼: 'QA-001', 品名: '繁中測試零件', 訂單數量: 10, 庫存金額: 1_200_000 });
  });
});

import { describe, expect, it } from 'vitest';
import { analyzeWorkOrders } from './analysis';
import { demoWorkOrders } from './demoData';
import type { WorkOrder } from './types';

const baseOrder: WorkOrder = {
  工單號碼: 'TEST-001', 品號: 'P-001', 品名: '測試零件', 訂單數量: 100, 已完成數量: 20,
  預計開始日: '2026-07-01', 預計完成日: '2026-07-15', 目前製程: '車削', 下一製程: '研磨',
  缺料狀態: '正常', 成套狀態: '已成套', 機台編號: 'MC-T', 庫存金額: 100000, 客戶交期: '2026-07-20',
};

describe('manufacturing_ops 分析規則', () => {
  it('Demo 至少有 20 筆且包含必要情境', () => {
    const result = analyzeWorkOrders(demoWorkOrders);
    expect(demoWorkOrders.length).toBeGreaterThanOrEqual(20);
    expect(result.orders.some((order) => order.risks.includes('逾期'))).toBe(true);
    expect(result.orders.some((order) => order.risks.includes('缺料'))).toBe(true);
    expect(result.orders.some((order) => order.risks.includes('未成套'))).toBe(true);
    expect(result.overloadedMachines.length).toBeGreaterThan(0);
  });

  it('未完成且已過預計完成日會標記逾期', () => {
    const result = analyzeWorkOrders([baseOrder], new Date('2026-07-17T12:00:00'));
    expect(result.orders[0].risks).toContain('逾期');
  });

  it('三日內且完成率偏低會標記可能延誤', () => {
    const order = { ...baseOrder, 預計完成日: '2026-07-19' };
    const result = analyzeWorkOrders([order], new Date('2026-07-17T12:00:00'));
    expect(result.orders[0].risks).toContain('可能延誤');
  });

  it('長交期缺料同時標記缺料與長交期物料', () => {
    const order = { ...baseOrder, 缺料狀態: '長交期缺料：特殊鋼材' };
    const result = analyzeWorkOrders([order], new Date('2026-07-17T12:00:00'));
    expect(result.orders[0].risks).toEqual(expect.arrayContaining(['缺料', '長交期物料']));
  });

  it('已完成工單不列入逾期或缺料', () => {
    const order = { ...baseOrder, 已完成數量: 100, 缺料狀態: '缺料：螺栓' };
    const result = analyzeWorkOrders([order], new Date('2026-07-17T12:00:00'));
    expect(result.orders[0].risks).not.toContain('逾期');
    expect(result.orders[0].risks).not.toContain('缺料');
  });

  it('三日邊界包含今日與第三日，但不包含第四日', () => {
    const today = new Date('2026-07-17T12:00:00');
    expect(analyzeWorkOrders([{ ...baseOrder, 預計完成日: '2026-07-17' }], today).orders[0].risks).toContain('可能延誤');
    expect(analyzeWorkOrders([{ ...baseOrder, 預計完成日: '2026-07-20' }], today).orders[0].risks).toContain('可能延誤');
    expect(analyzeWorkOrders([{ ...baseOrder, 預計完成日: '2026-07-21' }], today).orders[0].risks).not.toContain('可能延誤');
  });

  it('零訂單量與超額完成資料不會除以零或誤判逾期', () => {
    const result = analyzeWorkOrders([
      { ...baseOrder, 工單號碼: 'ZERO', 訂單數量: 0, 已完成數量: 0 },
      { ...baseOrder, 工單號碼: 'OVER', 訂單數量: 10, 已完成數量: 12 },
    ], new Date('2026-07-17T12:00:00'));
    expect(result.orders.every((order) => Number.isFinite(order.completionRate))).toBe(true);
    expect(result.orders.every((order) => !order.risks.includes('逾期'))).toBe(true);
  });

  it('缺料與未成套可同時判定，相同機台會合併負荷', () => {
    const orders = [
      { ...baseOrder, 工單號碼: 'MULTI-1', 缺料狀態: '缺料：Demo 鋼材', 成套狀態: '未成套', 機台編號: 'MC-SAME', 訂單數量: 200, 已完成數量: 0 },
      { ...baseOrder, 工單號碼: 'MULTI-2', 機台編號: 'MC-SAME', 訂單數量: 100, 已完成數量: 0 },
    ];
    const result = analyzeWorkOrders(orders, new Date('2026-07-17T12:00:00'));
    expect(result.orders[0].risks).toEqual(expect.arrayContaining(['缺料', '未成套', '機台高負荷']));
    expect(result.machineLoads[0]).toMatchObject({ machine: 'MC-SAME', remaining: 300, orderCount: 2, overloaded: true });
  });
});

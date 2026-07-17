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
});

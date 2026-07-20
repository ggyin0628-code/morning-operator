import { describe, expect, it } from 'vitest';
import { consequentialActions } from './approval';
import { manufacturingOpsPack } from './config';
import { requiredHeaders } from './types';

describe('manufacturing_ops 產業包 registry', () => {
  it('維持穩定 ID、能力、風險、核准與完整欄位', () => {
    expect(manufacturingOpsPack.id).toBe('manufacturing_ops');
    expect(manufacturingOpsPack.supports).toEqual(['reporting', 'document_ops', 'operations_alerts', 'scheduling']);
    expect(manufacturingOpsPack.baseRisk).toBe('medium');
    expect(manufacturingOpsPack.requiredApprovals).toEqual(['data_access', 'workflow_scope', 'schedule_change', 'outbound_message', 'production_delivery']);
    expect(manufacturingOpsPack.inputFields).toEqual(requiredHeaders);
  });

  it('八項禁止動作都只能走固定不執行護欄', () => {
    expect(consequentialActions.map((action) => action.label)).toEqual([
      '修改生產排程', '建立採購單', '修改 MES', '修改 SAP', '對客戶承諾交期', '刪除或關閉工單', 'Email 對外通知', 'LINE 對外通知',
    ]);
  });
});

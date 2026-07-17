import type { RequiredHeader } from './types';

export const manufacturingOpsPack = {
  id: 'manufacturing_ops',
  name: 'CNC 早安廠長',
  subtitle: 'AI 生產異常與缺料追蹤助手',
  locale: 'zh-TW',
  supports: ['reporting', 'document_ops', 'operations_alerts', 'scheduling'],
  inputFields: [
    '工單號碼', '品號', '品名', '訂單數量', '已完成數量', '預計開始日', '預計完成日',
    '目前製程', '下一製程', '缺料狀態', '成套狀態', '機台編號', '庫存金額', '客戶交期',
  ] satisfies RequiredHeader[],
  safeguards: [
    '不得自動修改生產排程',
    '不得自動建立採購單',
    '不得自動修改 MES 或 SAP',
    '不得自動對客戶承諾交期',
    '所有對外通知必須人工核准',
  ],
  thresholds: {
    machineCapacity: 220,
    inventoryAnomaly: 1_000_000,
    highRiskScore: 55,
  },
} as const;

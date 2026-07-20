import type { RequiredHeader } from './types';

export const manufacturingOpsPack = {
  id: 'manufacturing_ops',
  name: 'CNC 早安廠長',
  subtitle: 'AI 生產異常與缺料追蹤助手',
  locale: 'zh-TW',
  supports: ['reporting', 'document_ops', 'operations_alerts', 'scheduling'],
  baseRisk: 'medium',
  requiredApprovals: ['data_access', 'workflow_scope', 'schedule_change', 'outbound_message', 'production_delivery'],
  inputFields: [
    '工單號碼', '品號', '品名', '訂單數量', '已完成數量', '預計開始日', '預計完成日',
    '目前製程', '下一製程', '缺料狀態', '成套狀態', '機台編號', '庫存金額', '客戶交期',
  ] satisfies RequiredHeader[],
  safeguards: [
    '不得自動修改生產排程',
    '不得自動建立採購單',
    '不得自動修改 MES',
    '不得自動修改 SAP',
    '不得自動承諾客戶交期',
    '不得自動刪除或關閉工單',
    '不得自動寄 Email',
    '不得自動發 LINE',
  ],
  analysisRulesVersion: 'manufacturing-ops-rules-v2.0',
  thresholds: {
    delayWindowDays: 3,
    delayCompletionRate: 80,
    machineCapacity: 220,
    inventoryAnomaly: 1_000_000,
    highRiskScore: 55,
    criticalRiskScore: 80,
  },
  riskWeights: {
    逾期: 40,
    可能延誤: 25,
    缺料: 25,
    未成套: 15,
    機台高負荷: 15,
    庫存異常: 10,
    長交期物料: 20,
  },
} as const;

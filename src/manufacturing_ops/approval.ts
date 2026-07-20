import type { AnalyzedOrder, ApprovalStatus, RecommendationApproval } from './types';

export const approvalStatuses: ApprovalStatus[] = ['草稿', '待主管核准', '已核准', '已拒絕', 'Demo 不執行'];

export const consequentialActions = [
  { id: 'schedule', label: '修改生產排程', role: '生管主管', reversible: true },
  { id: 'purchase', label: '建立採購單', role: '採購主管', reversible: false },
  { id: 'mes', label: '修改 MES', role: '生產主管與系統管理員', reversible: false },
  { id: 'sap', label: '修改 SAP', role: '物管主管與系統管理員', reversible: false },
  { id: 'promise', label: '對客戶承諾交期', role: '業務主管', reversible: false },
  { id: 'close-order', label: '刪除或關閉工單', role: '廠長', reversible: false },
  { id: 'notify', label: 'Email 對外通知', role: '對外窗口主管', reversible: false },
  { id: 'notify-line', label: 'LINE 對外通知', role: '對外窗口主管', reversible: false },
] as const;

export type ConsequentialActionId = (typeof consequentialActions)[number]['id'];

export function blockConsequentialAction(actionId: ConsequentialActionId) {
  const action = consequentialActions.find((item) => item.id === actionId);
  if (!action) throw new Error('未知的正式營運動作。');
  return {
    action: action.label,
    requiredRole: action.role,
    reversible: action.reversible,
    approvalStatus: 'Demo 不執行' as const,
    executed: false as const,
    reason: 'Demo 未連接正式系統或對外通道，無論核准狀態皆不執行。',
  };
}

function roleFor(order: AnalyzedOrder) {
  if (order.risks.includes('缺料') || order.risks.includes('長交期物料')) return '物管主管／採購主管';
  if (order.risks.includes('機台高負荷')) return '生產主管／廠長';
  if (order.risks.includes('逾期') || order.risks.includes('可能延誤')) return '生管主管／廠長';
  return '生管主管';
}

export function recommendationApproval(order: AnalyzedOrder): RecommendationApproval {
  return {
    suggestion: order.suggestion,
    reason: order.risks.length ? `判定規則：${order.risks.join('、')}；風險等級 ${order.riskLevel}（${order.riskScore} 分）。` : '目前未觸發異常規則。',
    requiredRole: roleFor(order),
    reversible: true,
    demoStatus: 'Demo 不執行',
    nonExecutionReason: '此內容僅是管理建議；Demo 不修改排程、採購、MES、SAP、工單或對外通知。',
  };
}

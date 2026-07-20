export const requiredHeaders = [
  '工單號碼',
  '品號',
  '品名',
  '訂單數量',
  '已完成數量',
  '預計開始日',
  '預計完成日',
  '目前製程',
  '下一製程',
  '缺料狀態',
  '成套狀態',
  '機台編號',
  '庫存金額',
  '客戶交期',
] as const;

export type RequiredHeader = (typeof requiredHeaders)[number];

export interface WorkOrder {
  工單號碼: string;
  品號: string;
  品名: string;
  訂單數量: number;
  已完成數量: number;
  預計開始日: string;
  預計完成日: string;
  目前製程: string;
  下一製程: string;
  缺料狀態: string;
  成套狀態: string;
  機台編號: string;
  庫存金額: number;
  客戶交期: string;
}

export type RiskKind = '逾期' | '可能延誤' | '缺料' | '未成套' | '機台高負荷' | '庫存異常' | '長交期物料';
export type RiskLevel = '正常' | '需留意' | '高風險' | '重大風險';

export interface AnalyzedOrder extends WorkOrder {
  completionRate: number;
  daysToDue: number;
  riskScore: number;
  riskLevel: RiskLevel;
  risks: RiskKind[];
  suggestion: string;
}

export interface MachineLoad {
  machine: string;
  remaining: number;
  orderCount: number;
  loadPercent: number;
  overloaded: boolean;
}

export interface ManufacturingAnalysis {
  orders: AnalyzedOrder[];
  machineLoads: MachineLoad[];
  priorities: AnalyzedOrder[];
  overdueCount: number;
  shortageCount: number;
  highRiskCount: number;
  inventoryTotal: number;
  overloadedMachines: MachineLoad[];
}

export interface ImportError {
  row: number;
  orderId: string;
  reason: string;
}

export interface ImportResult {
  validRows: WorkOrder[];
  errors: ImportError[];
  totalRows: number;
}

export type DataSourceMode = 'none' | 'sample' | 'upload';

export type ApprovalStatus = '草稿' | '待主管核准' | '已核准' | '已拒絕' | '範例模式不執行';

export interface RecommendationApproval {
  suggestion: string;
  reason: string;
  requiredRole: string;
  reversible: boolean;
  demoStatus: '範例模式不執行';
  nonExecutionReason: string;
}

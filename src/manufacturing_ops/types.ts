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

export interface AnalyzedOrder extends WorkOrder {
  completionRate: number;
  daysToDue: number;
  riskScore: number;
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

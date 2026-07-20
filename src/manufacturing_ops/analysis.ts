import { manufacturingOpsPack } from './config';
import type { AnalyzedOrder, MachineLoad, ManufacturingAnalysis, RiskKind, RiskLevel, WorkOrder } from './types';

const dayDiff = (isoDate: string, today: Date) => {
  const target = new Date(`${isoDate}T12:00:00`);
  const base = new Date(today);
  base.setHours(12, 0, 0, 0);
  return Math.ceil((target.getTime() - base.getTime()) / 86_400_000);
};

const isIncomplete = (order: WorkOrder) => order.已完成數量 < order.訂單數量;

export function riskLevelFor(score: number): RiskLevel {
  if (score <= 0) return '正常';
  if (score < manufacturingOpsPack.thresholds.highRiskScore) return '需留意';
  if (score < manufacturingOpsPack.thresholds.criticalRiskScore) return '高風險';
  return '重大風險';
}

function suggestionFor(risks: RiskKind[], order: WorkOrder) {
  if (risks.includes('缺料') || risks.includes('長交期物料')) return `請物管確認「${order.缺料狀態.replace('缺料：', '')}」到料日，再由生管人工調整。`;
  if (risks.includes('逾期')) return `召集 ${order.目前製程} 現場確認剩餘量與可交付批次。`;
  if (risks.includes('機台高負荷')) return `檢視 ${order.機台編號} 待加工量，由主管判斷是否人工分流。`;
  if (risks.includes('未成套')) return '請裝配與物管核對未齊套項目，確認可否分批備料。';
  if (risks.includes('可能延誤')) return `今日確認 ${order.下一製程} 產能與交接時間。`;
  if (risks.includes('庫存異常')) return '請物管複核高庫存金額與實際占用狀態。';
  return '依原排程執行，明日持續追蹤。';
}

export function analyzeWorkOrders(workOrders: WorkOrder[], today = new Date()): ManufacturingAnalysis {
  const machineMap = new Map<string, { remaining: number; orderCount: number }>();

  workOrders.filter(isIncomplete).forEach((order) => {
    const current = machineMap.get(order.機台編號) ?? { remaining: 0, orderCount: 0 };
    current.remaining += Math.max(0, order.訂單數量 - order.已完成數量);
    current.orderCount += 1;
    machineMap.set(order.機台編號, current);
  });

  const machineLoads: MachineLoad[] = [...machineMap.entries()]
    .map(([machine, load]) => ({
      machine,
      ...load,
      loadPercent: Math.round((load.remaining / manufacturingOpsPack.thresholds.machineCapacity) * 100),
      overloaded: load.remaining > manufacturingOpsPack.thresholds.machineCapacity,
    }))
    .sort((a, b) => b.loadPercent - a.loadPercent);
  const overloaded = new Set(machineLoads.filter((item) => item.overloaded).map((item) => item.machine));

  const orders: AnalyzedOrder[] = workOrders.map((order) => {
    const incomplete = isIncomplete(order);
    const daysToDue = dayDiff(order.預計完成日, today);
    const completionRate = Math.min(100, Math.round((order.已完成數量 / Math.max(1, order.訂單數量)) * 100));
    const risks: RiskKind[] = [];
    if (incomplete && daysToDue < 0) risks.push('逾期');
    if (incomplete && daysToDue >= 0 && daysToDue <= manufacturingOpsPack.thresholds.delayWindowDays && (completionRate < manufacturingOpsPack.thresholds.delayCompletionRate || order.缺料狀態 !== '正常' || order.成套狀態 !== '已成套')) risks.push('可能延誤');
    if (incomplete && order.缺料狀態 !== '正常') risks.push('缺料');
    if (incomplete && order.成套狀態 !== '已成套') risks.push('未成套');
    if (incomplete && overloaded.has(order.機台編號)) risks.push('機台高負荷');
    if (order.庫存金額 >= manufacturingOpsPack.thresholds.inventoryAnomaly) risks.push('庫存異常');
    if (incomplete && order.缺料狀態.includes('長交期')) risks.push('長交期物料');
    const riskScore = Math.min(100, risks.reduce((sum, risk) => sum + manufacturingOpsPack.riskWeights[risk], 0));
    return { ...order, completionRate, daysToDue, riskScore, riskLevel: riskLevelFor(riskScore), risks, suggestion: suggestionFor(risks, order) };
  });

  return {
    orders,
    machineLoads,
    priorities: orders.filter((item) => item.riskScore > 0).sort((a, b) => b.riskScore - a.riskScore || a.daysToDue - b.daysToDue).slice(0, 8),
    overdueCount: orders.filter((item) => item.risks.includes('逾期')).length,
    shortageCount: orders.filter((item) => item.risks.includes('缺料')).length,
    highRiskCount: orders.filter((item) => item.riskScore >= manufacturingOpsPack.thresholds.highRiskScore).length,
    inventoryTotal: orders.reduce((sum, item) => sum + item.庫存金額, 0),
    overloadedMachines: machineLoads.filter((item) => item.overloaded),
  };
}

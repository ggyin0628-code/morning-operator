import { recommendationApproval } from './approval';
import type { AuthorizationRecord } from './authorization';
import type { ApprovalStatus, ImportError, ManufacturingAnalysis, WorkOrder } from './types';

export interface ReportMetadata {
  source: string;
  uploadTime: string;
  analysisTime: string;
  rulesVersion: string;
  totalRows: number;
  successRows: number;
  failedRows: number;
  authorization: AuthorizationRecord | null;
  approvalStatus: ApprovalStatus;
}

const escapeHtml = (value: string | number) => String(value)
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

const escapeCsv = (value: string | number) => {
  const text = String(value);
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
};

export function buildDailyReport(analysis: ManufacturingAnalysis, metadata: ReportMetadata) {
  const authorizationText = metadata.authorization
    ? `${metadata.authorization.authorizationStatus}（${escapeHtml(metadata.authorization.authorizationTime)}）`
    : '範例資料免正式授權';
  const rows = analysis.priorities.map((order) => {
    const approval = recommendationApproval(order);
    return `<tr><td>${escapeHtml(order.工單號碼)}</td><td>${escapeHtml(order.品名)}</td><td>${escapeHtml(order.risks.join('、'))}</td><td>${escapeHtml(order.riskLevel)}（${order.riskScore}）</td><td>${escapeHtml(approval.suggestion)}</td><td>${escapeHtml(approval.reason)}</td><td>${escapeHtml(approval.requiredRole)}</td><td>${approval.reversible ? '是' : '否'}</td><td>${approval.demoStatus}</td><td>${escapeHtml(approval.nonExecutionReason)}</td></tr>`;
  }).join('');
  return `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CNC 早安廠長每日報告</title><style>body{font-family:system-ui,sans-serif;margin:32px;color:#172b3a}h1{color:#0b534f}section{margin:20px 0;padding:16px;border:1px solid #ccd8de;border-radius:8px}.table-wrap{overflow-x:auto}table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #d7e0e5;padding:8px;text-align:left;vertical-align:top}.notice{background:#fff5df;padding:12px}@media print{@page{size:landscape;margin:10mm}body{margin:0;font-size:10px}section{break-inside:avoid}table{font-size:8px}th,td{padding:4px}}</style></head><body><h1>CNC 早安廠長｜每日生產異常報告</h1><p>產生時間：${escapeHtml(metadata.analysisTime)}｜上傳時間：${escapeHtml(metadata.uploadTime)}｜資料來源：${escapeHtml(metadata.source)}｜規則版本：${escapeHtml(metadata.rulesVersion)}</p><section><h2>摘要</h2><p>資料 ${metadata.totalRows} 筆；成功 ${metadata.successRows} 筆；失敗 ${metadata.failedRows} 筆；逾期 ${analysis.overdueCount} 筆；缺料 ${analysis.shortageCount} 筆；高風險 ${analysis.highRiskCount} 筆。</p><p>授權狀態：${authorizationText}｜核准狀態：${escapeHtml(metadata.approvalStatus)}</p></section><section><h2>今日優先處理清單</h2><div class="table-wrap"><table><thead><tr><th>工單</th><th>品名</th><th>異常類型</th><th>風險等級</th><th>建議內容</th><th>判定原因</th><th>所需核准角色</th><th>可逆</th><th>範例模式執行狀態</th><th>不執行原因</th></tr></thead><tbody>${rows}</tbody></table></div></section><p class="notice">本報告僅供管理參考；不會修改 MES、SAP、排程或採購單，也不會寄送 Email／LINE 或對客戶承諾交期。</p></body></html>`;
}

export function buildAnomalyCsv(analysis: ManufacturingAnalysis) {
  const header = ['工單號碼', '品號', '品名', '異常類型', '風險等級', '風險分數', '判定原因', '建議內容', '所需核准角色', '是否可逆', '範例模式執行狀態', '不執行原因'];
  const rows = analysis.orders.filter((order) => order.risks.length).map((order) => {
    const approval = recommendationApproval(order);
    return [order.工單號碼, order.品號, order.品名, order.risks.join('／'), order.riskLevel, order.riskScore, approval.reason, approval.suggestion, approval.requiredRole, approval.reversible ? '是' : '否', approval.demoStatus, approval.nonExecutionReason];
  });
  return [header, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\n');
}

export function buildErrorCsv(errors: ImportError[]) {
  const rows = [['資料列', '工單號碼', '錯誤原因'], ...errors.map((error) => [error.row, error.orderId, error.reason])];
  return rows.map((row) => row.map(escapeCsv).join(',')).join('\n');
}

export function downloadTextFile(content: string, filename: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export const workOrderPreview = (orders: WorkOrder[]) => orders.slice(0, 5);

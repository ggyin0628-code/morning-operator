import { Ban, CheckCircle2, LockKeyhole } from 'lucide-react';
import { approvalStatuses, consequentialActions, recommendationApproval, type ApprovalStatus, type AnalyzedOrder } from '../manufacturing_ops';

interface Props {
  priorities: AnalyzedOrder[];
  approvalStatus: ApprovalStatus;
  onApprovalChange: (status: ApprovalStatus) => void;
}

export function ApprovalPanel({ priorities, approvalStatus, onApprovalChange }: Props) {
  const visibleApprovalStatus = (status: ApprovalStatus) => status;
  return (
    <section className="panel approval-panel" id="approval-boundaries">
      <div className="panel-heading"><div><span className="section-kicker">APPROVAL GATE</span><h2>操作核准與範例模式護欄</h2></div><LockKeyhole size={24} /></div>
      <div className="approval-toolbar"><label>目前核准狀態<select aria-label="核准狀態" value={approvalStatus} onChange={(event) => onApprovalChange(event.target.value as ApprovalStatus)}>{approvalStatuses.map((status) => <option value={status} key={status}>{visibleApprovalStatus(status)}</option>)}</select></label><p>核准狀態只供範例流程檢視；即使選擇「已核准」，正式營運動作仍不會執行。</p></div>
      <div className="blocked-actions">{consequentialActions.map((action) => <article key={action.id}><Ban size={16} /><div><strong>{action.label}</strong><span>核准角色：{action.role} · {action.reversible ? '可逆' : '不可逆'}</span></div><b data-testid="blocked-action-status">範例模式不執行</b></article>)}</div>
      <div className="recommendation-audit">
        <h3>每日報告建議核准欄位</h3>
        {priorities.slice(0, 5).map((order) => {
          const item = recommendationApproval(order);
          return <article key={order.工單號碼}><div><strong>{order.工單號碼} · {order.品名}</strong><p>{item.suggestion}</p></div><dl><div><dt>判定原因</dt><dd>{item.reason}</dd></div><div><dt>所需核准角色</dt><dd>{item.requiredRole}</dd></div><div><dt>是否可逆</dt><dd>{item.reversible ? '是（僅建議）' : '否'}</dd></div><div><dt>範例模式執行狀態</dt><dd>{visibleApprovalStatus(item.demoStatus)}</dd></div><div><dt>不執行原因</dt><dd>{item.nonExecutionReason}</dd></div></dl></article>;
        })}
        {!priorities.length && <div className="empty"><CheckCircle2 size={18} />執行分析後顯示建議的完整核准欄位。</div>}
      </div>
    </section>
  );
}

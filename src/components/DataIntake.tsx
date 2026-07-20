import { useRef, type ChangeEvent, type DragEvent } from 'react';
import { AlertTriangle, ArrowDownToLine, CheckCircle2, FileSpreadsheet, ShieldCheck, Upload } from 'lucide-react';
import {
  AUTHORIZATION_VERSION, authorizationItems, hasCompleteAuthorization, manufacturingOpsPack,
  requiredHeaders, type AuthorizationChecks, type AuthorizationItemId, type AuthorizationRecord,
  type ApprovalStatus, type ImportError, type WorkOrder,
} from '../manufacturing_ops';

const fieldHints: Record<string, string> = {
  工單號碼: '唯一工單識別碼，例如 MO-260701', 品號: '零件或產品編碼', 品名: '繁體中文品項名稱',
  訂單數量: '非負整數', 已完成數量: '非負整數，且不可大於訂單數量', 預計開始日: 'YYYY-MM-DD 或有效 Excel 日期',
  預計完成日: 'YYYY-MM-DD 或有效 Excel 日期', 目前製程: '目前實際加工站', 下一製程: '下一個預定站點',
  缺料狀態: '正常、缺料：項目、長交期缺料：項目', 成套狀態: '已成套、部分成套、未成套',
  機台編號: '例如 MC-01', 庫存金額: '新台幣非負數值', 客戶交期: 'YYYY-MM-DD 或有效 Excel 日期',
};

interface Props {
  checks: AuthorizationChecks;
  onCheck: (id: AuthorizationItemId, checked: boolean) => void;
  authorizationRecord: AuthorizationRecord | null;
  demoSessionId: string;
  stagedOrders: WorkOrder[];
  importErrors: ImportError[];
  source: string;
  uploadTime: string;
  analysisTime: string;
  approvalStatus: ApprovalStatus;
  onFile: (file?: File) => void;
  onBlockedUpload: () => void;
  onLoadDemo: () => void;
  onDownloadCsv: () => void;
  onDownloadXlsx: () => void;
  onDownloadErrors: () => void;
  onRunAnalysis: () => void;
}

export function DataIntake(props: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const authorized = hasCompleteAuthorization(props.checks);

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    props.onFile(event.target.files?.[0]);
    event.target.value = '';
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (!authorized) return props.onBlockedUpload();
    props.onFile(event.dataTransfer.files[0]);
  }

  return (
    <section className="intake-grid" id="data-authorization">
      <article className="panel authorization-panel">
        <div className="panel-heading"><div><span className="section-kicker">DATA AUTHORIZATION</span><h2>資料授權確認</h2></div><ShieldCheck size={24} /></div>
        <p className="panel-intro">四項皆須由使用者主動勾選。系統只記錄時間、Demo session ID、版本與狀態，不記錄姓名、電話、Email 或身分證字號。</p>
        <div className="authorization-list">
          {authorizationItems.map((item) => (
            <label key={item.id}>
              <input type="checkbox" checked={props.checks[item.id]} onChange={(event) => props.onCheck(item.id, event.target.checked)} />
              <span>{item.label}</span>
            </label>
          ))}
        </div>
        {!authorized && <div className="inline-warning"><AlertTriangle size={16} />請先完成全部四項資料授權確認，才能上傳或執行分析。</div>}
        <dl className="authorization-record">
          <div><dt>授權狀態</dt><dd className={props.authorizationRecord ? 'good' : 'pending'}>{props.authorizationRecord?.authorizationStatus ?? '未授權'}</dd></div>
          <div><dt>授權時間</dt><dd>{props.authorizationRecord?.authorizationTime ?? '—'}</dd></div>
          <div><dt>Demo session ID</dt><dd>{props.demoSessionId}</dd></div>
          <div><dt>授權版本</dt><dd>{AUTHORIZATION_VERSION}</dd></div>
        </dl>
      </article>

      <article className="panel delivery-panel">
        <div className="panel-heading"><div><span className="section-kicker">DELIVERY WORKFLOW</span><h2>範本、上傳與分析</h2></div><FileSpreadsheet size={24} /></div>
        <div className="template-actions">
          <button className="secondary" onClick={props.onDownloadXlsx}><ArrowDownToLine size={15} />Excel Demo 範本</button>
          <button className="secondary" onClick={props.onDownloadCsv}><ArrowDownToLine size={15} />CSV Demo 範本</button>
          <button className="secondary" onClick={props.onLoadDemo}><CheckCircle2 size={15} />一鍵載入 Demo 資料</button>
        </div>
        <details className="field-spec" open>
          <summary>上傳欄位規格（共 {requiredHeaders.length} 欄）</summary>
          <div className="field-spec-grid">{requiredHeaders.map((header) => <div key={header}><strong>{header}</strong><span>{fieldHints[header]}</span></div>)}</div>
        </details>
        <div className={`drop-zone ${authorized ? '' : 'locked'}`} onDragOver={(event) => event.preventDefault()} onDrop={handleDrop}>
          <Upload size={23} /><div><strong>上傳 Excel／CSV</strong><span>{authorized ? '拖曳檔案到此，或選擇檔案；只在瀏覽器記憶體處理。' : '完成四項授權確認後才可選擇檔案。'}</span></div>
          <button className="primary compact" disabled={!authorized} onClick={() => authorized ? inputRef.current?.click() : props.onBlockedUpload()}>選擇檔案</button>
          <input ref={inputRef} hidden type="file" accept=".csv,.xlsx,.xls" onChange={handleFile} />
        </div>
        <button className="analysis-button" onClick={props.onRunAnalysis}><ShieldCheck size={17} />執行生產異常分析</button>
      </article>

      <article className="panel metadata-panel">
        <div className="panel-heading"><div><span className="section-kicker">AUDIT METADATA</span><h2>交付狀態</h2></div></div>
        <dl className="metadata-grid">
          <div><dt>Demo 模式</dt><dd>啟用</dd></div><div><dt>資料來源</dt><dd>{props.source}</dd></div>
          <div><dt>上傳時間</dt><dd>{props.uploadTime || '—'}</dd></div><div><dt>分析時間</dt><dd>{props.analysisTime || '—'}</dd></div>
          <div><dt>分析規則版本</dt><dd>{manufacturingOpsPack.analysisRulesVersion}</dd></div><div><dt>資料筆數</dt><dd>{props.stagedOrders.length + props.importErrors.length}</dd></div>
          <div><dt>成功筆數</dt><dd>{props.stagedOrders.length}</dd></div><div><dt>失敗筆數</dt><dd>{props.importErrors.length}</dd></div>
          <div><dt>授權狀態</dt><dd>{props.authorizationRecord?.authorizationStatus ?? '未授權'}</dd></div><div><dt>核准狀態</dt><dd>{props.approvalStatus}</dd></div>
        </dl>
      </article>

      <article className="panel preview-panel">
        <div className="panel-heading"><div><span className="section-kicker">DATA PREVIEW</span><h2>上傳後資料預覽</h2></div><span className="count-chip">前 5 筆</span></div>
        {props.stagedOrders.length ? <div className="table-wrap"><table><thead><tr><th>工單號碼</th><th>品號／品名</th><th>數量</th><th>製程</th><th>缺料／成套</th><th>機台</th></tr></thead><tbody>{props.stagedOrders.slice(0, 5).map((order) => <tr key={order.工單號碼}><td><strong>{order.工單號碼}</strong></td><td>{order.品號}<small>{order.品名}</small></td><td>{order.已完成數量}／{order.訂單數量}</td><td>{order.目前製程}<small>→ {order.下一製程}</small></td><td>{order.缺料狀態}<small>{order.成套狀態}</small></td><td>{order.機台編號}</td></tr>)}</tbody></table></div> : <div className="empty">尚未載入資料。</div>}
        {props.importErrors.length > 0 && <div className="import-errors"><div><strong>錯誤資料列與原因</strong><button onClick={props.onDownloadErrors}><ArrowDownToLine size={14} />下載錯誤報告</button></div><ul>{props.importErrors.slice(0, 8).map((error) => <li key={`${error.row}-${error.orderId}`}><span>第 {error.row} 列 {error.orderId && `· ${error.orderId}`}</span>{error.reason}</li>)}</ul></div>}
      </article>
    </section>
  );
}

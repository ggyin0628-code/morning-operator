import { useRef, type ChangeEvent, type DragEvent } from 'react';
import { AlertTriangle, ArrowDownToLine, CheckCircle2, FileSpreadsheet, ShieldCheck, Upload } from 'lucide-react';
import {
  AUTHORIZATION_VERSION, authorizationItems, hasCompleteAuthorization, manufacturingOpsPack,
  requiredHeaders, uploadLimitLabels, uploadLimits, type AuthorizationChecks, type AuthorizationItemId, type AuthorizationRecord,
  type ApprovalStatus, type DataSourceMode, type ImportError, type WorkOrder,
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
  sourceMode: DataSourceMode;
  stagedOrders: WorkOrder[];
  importErrors: ImportError[];
  source: string;
  uploadTime: string;
  analysisTime: string;
  approvalStatus: ApprovalStatus;
  onFile: (file?: File) => void;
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
    props.onFile(event.dataTransfer.files[0]);
  }

  const authorizationStatus = props.sourceMode === 'sample'
    ? '範例資料免正式授權'
    : props.authorizationRecord?.authorizationStatus ?? (props.sourceMode === 'upload' ? '未授權' : '未適用');

  return (
    <section className="intake-grid" id="data-authorization">
      <article className="panel authorization-panel">
        <div className="panel-heading"><div><span className="section-kicker">DATA AUTHORIZATION</span><h2>資料授權確認</h2></div><ShieldCheck size={24} /></div>
        <p className="panel-intro">使用者上傳 CSV／XLSX 時，四項皆須主動勾選。系統只記錄授權時間、本機 session ID、版本與狀態，不記錄姓名、電話、Email 或身分證字號。</p>
        <div className="authorization-list">
          {authorizationItems.map((item) => (
            <label key={item.id}>
              <input type="checkbox" disabled={props.sourceMode === 'sample'} checked={props.checks[item.id]} onChange={(event) => props.onCheck(item.id, event.target.checked)} />
              <span>{item.label}</span>
            </label>
          ))}
        </div>
        {props.sourceMode === 'sample'
          ? <div className="inline-warning sample-ready"><CheckCircle2 size={16} />內建範例資料不建立正式授權紀錄，可直接執行分析。</div>
          : props.sourceMode === 'upload' && !authorized
            ? <div className="inline-warning"><AlertTriangle size={16} />請先完成全部四項資料授權確認，才能執行分析。</div>
            : <div className="inline-warning neutral"><ShieldCheck size={16} />上傳檔案可先在本機預覽；執行分析前必須完成四項授權。</div>}
        <dl className="authorization-record">
          <div><dt>授權狀態</dt><dd data-testid="authorization-status" className={props.authorizationRecord || props.sourceMode === 'sample' ? 'good' : 'pending'}>{authorizationStatus}</dd></div>
          <div><dt>授權時間</dt><dd data-testid="authorization-time">{props.authorizationRecord?.authorizationTime ?? '—'}</dd></div>
          <div><dt>本機 session ID</dt><dd>{props.demoSessionId}</dd></div>
          <div><dt>授權版本</dt><dd>{AUTHORIZATION_VERSION}</dd></div>
        </dl>
      </article>

      <article className="panel delivery-panel">
        <div className="panel-heading"><div><span className="section-kicker">DELIVERY WORKFLOW</span><h2>範本、上傳與分析</h2></div><FileSpreadsheet size={24} /></div>
        <div className="template-actions">
          <button className="secondary" onClick={props.onDownloadXlsx}><ArrowDownToLine size={15} />Excel 範例範本</button>
          <button className="secondary" onClick={props.onDownloadCsv}><ArrowDownToLine size={15} />CSV 範例範本</button>
          <button className="secondary" onClick={props.onLoadDemo}><CheckCircle2 size={15} />載入範例資料</button>
        </div>
        <details className="field-spec" open>
          <summary>上傳欄位規格（共 {requiredHeaders.length} 欄）</summary>
          <div className="field-spec-grid">{requiredHeaders.map((header) => <div key={header}><strong>{header}</strong><span>{fieldHints[header]}</span></div>)}</div>
        </details>
        <div className="drop-zone" onDragOver={(event) => event.preventDefault()} onDrop={handleDrop}>
          <Upload size={23} /><div><strong>上傳 CSV／XLSX</strong><span data-testid="upload-security-limits">支援 {uploadLimitLabels.supportedFormats}，單檔上限 {uploadLimitLabels.maxFileSize}，最多 {uploadLimits.maxRows.toLocaleString('en-US')} 筆、{uploadLimits.maxColumns} 欄及 {uploadLimits.maxSheets} 張工作表。</span><span>不支援 XLS、XLSM、XLSB；不接受公式或巨集。檔案只在目前瀏覽器處理，不傳送到外部服務。</span></div>
          <button className="primary compact" onClick={() => inputRef.current?.click()}>選擇檔案</button>
          <input ref={inputRef} data-testid="work-order-file-input" hidden type="file" accept=".csv,.xlsx" onChange={handleFile} />
        </div>
        <button className="analysis-button" onClick={props.onRunAnalysis}><ShieldCheck size={17} />執行生產異常分析</button>
      </article>

      <article className="panel metadata-panel">
        <div className="panel-heading"><div><span className="section-kicker">AUDIT METADATA</span><h2>交付狀態</h2></div></div>
        <dl className="metadata-grid">
          <div><dt>範例模式</dt><dd>{props.sourceMode === 'sample' ? '啟用' : '關閉'}</dd></div><div><dt>資料來源</dt><dd>{props.source}</dd></div>
          <div><dt>上傳時間</dt><dd>{props.uploadTime || '—'}</dd></div><div><dt>分析時間</dt><dd>{props.analysisTime || '—'}</dd></div>
          <div><dt>分析規則版本</dt><dd>{manufacturingOpsPack.analysisRulesVersion}</dd></div><div><dt>資料筆數</dt><dd>{props.stagedOrders.length + props.importErrors.length}</dd></div>
          <div><dt>成功筆數</dt><dd>{props.stagedOrders.length}</dd></div><div><dt>失敗筆數</dt><dd>{props.importErrors.length}</dd></div>
          <div><dt>授權狀態</dt><dd>{authorizationStatus}</dd></div><div><dt>核准狀態</dt><dd>{props.approvalStatus}</dd></div>
        </dl>
      </article>

      <article className="panel preview-panel" data-testid="data-preview">
        <div className="panel-heading"><div><span className="section-kicker">DATA PREVIEW</span><h2>上傳後資料預覽</h2></div><span className="count-chip">前 5 筆</span></div>
        {props.stagedOrders.length ? <div className="table-wrap"><table><thead><tr><th>工單號碼</th><th>品號／品名</th><th>數量</th><th>製程</th><th>缺料／成套</th><th>機台</th></tr></thead><tbody>{props.stagedOrders.slice(0, 5).map((order) => <tr key={order.工單號碼}><td><strong>{order.工單號碼}</strong></td><td>{order.品號}<small>{order.品名}</small></td><td>{order.已完成數量}／{order.訂單數量}</td><td>{order.目前製程}<small>→ {order.下一製程}</small></td><td>{order.缺料狀態}<small>{order.成套狀態}</small></td><td>{order.機台編號}</td></tr>)}</tbody></table></div> : <div className="empty">尚未載入資料。</div>}
        {props.importErrors.length > 0 && <div className="import-errors"><div><strong>錯誤資料列與原因</strong><button onClick={props.onDownloadErrors}><ArrowDownToLine size={14} />下載錯誤報告</button></div><ul>{props.importErrors.slice(0, 8).map((error) => <li key={`${error.row}-${error.orderId}`}><span>第 {error.row} 列 {error.orderId && `· ${error.orderId}`}</span>{error.reason}</li>)}</ul></div>}
      </article>
    </section>
  );
}

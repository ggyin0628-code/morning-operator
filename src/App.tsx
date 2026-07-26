import { useMemo, useState } from 'react';
import {
  AlertTriangle, ArrowDownToLine, BellRing, Boxes, CalendarClock, CheckCircle2, ChevronRight,
  CircleDollarSign, Eraser, Factory, FileDown, Gauge, Info, PackageCheck, Printer,
  RefreshCcw, Search, ShieldCheck, Siren, Sparkles, Wrench,
} from 'lucide-react';
import { ApprovalPanel } from './components/ApprovalPanel';
import { CommercialSection } from './components/CommercialSection';
import { DataIntake } from './components/DataIntake';
import { TeacherAcceptance } from './components/TeacherAcceptance';
import {
  analyzeWorkOrders, buildAnomalyCsv, buildDailyReport, buildErrorCsv, createAuthorizationRecord,
  createDemoSessionId, demoWorkOrders, downloadDemoCsv, downloadDemoXlsx, downloadTextFile,
  emptyAuthorizationChecks, manufacturingOpsPack, parseWorkOrderFileDetailed,
  type AnalyzedOrder, type ApprovalStatus, type AuthorizationChecks, type AuthorizationItemId,
  type AuthorizationRecord, type DataSourceMode, type ImportError, type RiskKind, type WorkOrder,
} from './manufacturing_ops';

type FilterKey = '全部' | RiskKind;

const money = new Intl.NumberFormat('zh-TW', { style: 'currency', currency: 'TWD', maximumFractionDigits: 0 });
const number = new Intl.NumberFormat('zh-TW');
const formatTime = (value: Date) => new Intl.DateTimeFormat('zh-TW', { dateStyle: 'medium', timeStyle: 'medium' }).format(value);

const riskClass: Record<RiskKind, string> = {
  逾期: 'red', 可能延誤: 'amber', 缺料: 'red', 未成套: 'amber', 機台高負荷: 'purple', 庫存異常: 'blue', 長交期物料: 'purple',
};

function StatCard({ label, value, hint, icon: Icon, tone }: { label: string; value: string | number; hint: string; icon: typeof Factory; tone: string }) {
  return <article className={`stat-card ${tone}`}><div className="stat-icon"><Icon size={20} /></div><div><span className="stat-label">{label}</span><strong>{value}</strong><small>{hint}</small></div></article>;
}

function Progress({ value }: { value: number }) {
  return <div className="progress" aria-label={`完成 ${value}%`}><span style={{ width: `${value}%` }} /></div>;
}

function RiskPills({ order }: { order: AnalyzedOrder }) {
  if (!order.risks.length) return <span className="pill ok"><CheckCircle2 size={12} />正常</span>;
  return <div className="pill-row">{order.risks.map((risk) => <span className={`pill ${riskClass[risk]}`} key={risk}>{risk}</span>)}</div>;
}

export default function App() {
  const [stagedOrders, setStagedOrders] = useState<WorkOrder[]>([]);
  const [analyzedOrders, setAnalyzedOrders] = useState<WorkOrder[]>([]);
  const [importErrors, setImportErrors] = useState<ImportError[]>([]);
  const [sourceMode, setSourceMode] = useState<DataSourceMode>('none');
  const [source, setSource] = useState('尚未載入');
  const [uploadTime, setUploadTime] = useState('');
  const [analysisTime, setAnalysisTime] = useState('');
  const [checks, setChecks] = useState<AuthorizationChecks>(emptyAuthorizationChecks);
  const [authorizationRecord, setAuthorizationRecord] = useState<AuthorizationRecord | null>(null);
  const [demoSessionId, setDemoSessionId] = useState(createDemoSessionId);
  const [approvalStatus, setApprovalStatus] = useState<ApprovalStatus>('草稿');
  const [filter, setFilter] = useState<FilterKey>('全部');
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState('尚未載入資料。請載入範例資料或上傳 CSV／XLSX。');
  const [error, setError] = useState('');
  const [showAll, setShowAll] = useState(false);
  const analysis = useMemo(() => analyzeWorkOrders(analyzedOrders), [analyzedOrders]);
  const hasAnalysis = Boolean(analyzedOrders.length && analysisTime);

  const filtered = useMemo(() => analysis.orders.filter((order) => {
    const matchFilter = filter === '全部' || order.risks.includes(filter);
    const q = query.toLowerCase().trim();
    return matchFilter && (!q || [order.工單號碼, order.品號, order.品名, order.機台編號].some((value) => value.toLowerCase().includes(q)));
  }), [analysis.orders, filter, query]);

  const visibleOrders = showAll ? filtered : filtered.slice(0, 10);
  const todayLabel = new Intl.DateTimeFormat('zh-TW', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' }).format(new Date());

  function invalidateAnalysis() {
    setAnalyzedOrders([]);
    setAuthorizationRecord(null);
    setAnalysisTime('');
    setApprovalStatus('草稿');
    setFilter('全部');
  }

  function updateCheck(id: AuthorizationItemId, checked: boolean) {
    setChecks((current) => ({ ...current, [id]: checked }));
    if (!checked && authorizationRecord) {
      invalidateAnalysis();
      setMessage('授權已撤回，既有分析與報告狀態已清除；資料仍只留在目前瀏覽器預覽。');
    }
    setError('');
  }

  async function importFile(file?: File) {
    if (!file) return;
    setError('');
    try {
      const result = await parseWorkOrderFileDetailed(file);
      setStagedOrders(result.validRows);
      setImportErrors(result.errors);
      setSourceMode('upload');
      setSource(`本機檔案：${file.name}`);
      setUploadTime(formatTime(new Date()));
      setChecks(emptyAuthorizationChecks());
      invalidateAnalysis();
      setMessage(`檔案已完成預覽，完成資料授權後即可分析。共 ${result.totalRows} 筆，成功 ${result.validRows.length} 筆，失敗 ${result.errors.length} 筆。`);
      if (!result.validRows.length) setError('沒有可分析的有效資料列，請下載錯誤報告並修正。');
    } catch (caught) {
      setStagedOrders([]);
      setImportErrors([]);
      setSourceMode('none');
      setSource('尚未載入');
      setUploadTime('');
      setChecks(emptyAuthorizationChecks());
      invalidateAnalysis();
      setError(caught instanceof Error ? caught.message : '檔案解析失敗。');
    }
  }

  function loadDemo() {
    setStagedOrders(demoWorkOrders);
    setImportErrors([]);
    setSourceMode('sample');
    setSource('系統內建範例資料（24 筆）');
    setUploadTime(formatTime(new Date()));
    setChecks(emptyAuthorizationChecks());
    invalidateAnalysis();
    setMessage('24 筆範例工單已載入，可開始分析。');
    setError('');
  }

  function runAnalysis() {
    setError('');
    if (!stagedOrders.length || sourceMode === 'none') return setError('目前沒有可分析的有效資料，請先載入範例資料或上傳範本。');
    try {
      const record = sourceMode === 'upload' ? createAuthorizationRecord(checks, demoSessionId) : null;
      setAuthorizationRecord(record);
      setAnalyzedOrders(stagedOrders);
      setAnalysisTime(formatTime(new Date()));
      setApprovalStatus('草稿');
      setMessage(`分析完成：${stagedOrders.length} 筆有效工單。所有結果均為管理建議，範例模式不執行正式營運動作。`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '授權未完成，無法執行分析。');
    }
  }

  function resetAll() {
    setStagedOrders([]);
    setAnalyzedOrders([]);
    setImportErrors([]);
    setChecks(emptyAuthorizationChecks());
    setAuthorizationRecord(null);
    setDemoSessionId(createDemoSessionId());
    setSourceMode('none');
    setSource('尚未載入');
    setUploadTime('');
    setAnalysisTime('');
    setApprovalStatus('草稿');
    setFilter('全部');
    setQuery('');
    setShowAll(false);
    setMessage('範例資料、上傳資料、授權狀態與分析結果已從目前頁面清除。');
    setError('');
  }

  function requireReport(action: () => void) {
    if (!hasAnalysis) return setError('尚未完成分析，不可建立、下載或列印每日報告。');
    setError('');
    action();
  }

  function metadata() {
    return {
      source, uploadTime: uploadTime || '內建資料', analysisTime,
      rulesVersion: manufacturingOpsPack.analysisRulesVersion,
      totalRows: stagedOrders.length + importErrors.length, successRows: stagedOrders.length,
      failedRows: importErrors.length, authorization: authorizationRecord, approvalStatus,
    };
  }

  function downloadReport() {
    requireReport(() => downloadTextFile(buildDailyReport(analysis, metadata()), `CNC_早安廠長_每日報告_${new Date().toISOString().slice(0, 10)}.html`, 'text/html;charset=utf-8'));
  }

  function exportAnomalies() {
    requireReport(() => downloadTextFile(`\ufeff${buildAnomalyCsv(analysis)}`, 'CNC_早安廠長_異常工單.csv', 'text/csv;charset=utf-8'));
  }

  const filters: FilterKey[] = ['全部', '逾期', '可能延誤', '缺料', '未成套', '機台高負荷', '庫存異常', '長交期物料'];
  const heroSubtitle = hasAnalysis
    ? `今天先處理這 ${analysis.priorities.length} 件事。`
    : sourceMode === 'sample'
      ? '範例資料已就緒，可開始分析。'
      : sourceMode === 'upload'
        ? '檔案已完成預覽，等待資料授權。'
        : '載入資料，開始掌握今日生產風險。';
  const heroStatus = hasAnalysis ? '今日分析已完成' : sourceMode === 'sample' ? '範例資料已就緒' : sourceMode === 'upload' ? '待資料授權' : '尚未載入資料';

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="CNC 早安廠長首頁"><span className="brand-mark"><Factory size={24} /></span><span><strong>CNC 早安廠長</strong><small>AI 生產異常與缺料追蹤助手</small></span></a>
        <nav><a href="#quick-experience">快速體驗</a><a href="#dashboard">營運總覽</a><a href="#orders">異常工單</a><a href="#plans">導入方案</a></nav>
        <div className="top-actions"><span className="demo-badge"><span />範例模式</span><button className="icon-button" aria-label="通知功能未啟用" disabled title="範例模式不寄送通知"><BellRing size={19} /></button></div>
      </header>

      <main id="top">
        <section className="hero" id="dashboard"><div className="hero-copy"><div className="eyebrow"><Sparkles size={15} />每日異常摘要 · {todayLabel}</div><h1>早安，廠長。<br /><span>{heroSubtitle}</span></h1><p>從工單進度、缺料、成套與機台負荷找出生產風險。系統只提供判讀與建議，不會執行排程、採購、MES、SAP 或對外通知。</p></div><div className="hero-status"><ShieldCheck size={28} /><div><span>本機生產風險分析</span><strong data-testid="hero-status">{heroStatus}</strong><small>{manufacturingOpsPack.analysisRulesVersion}</small></div></div></section>

        {(message || error) && <div className={`notice ${error ? 'error' : ''}`} role="status">{error ? <AlertTriangle size={17} /> : <Info size={17} />}<span>{error || message}</span>{stagedOrders.length === 0 && <button onClick={loadDemo}><RefreshCcw size={14} />載入範例資料</button>}</div>}

        <TeacherAcceptance onStart={() => { loadDemo(); window.location.hash = 'data-authorization'; }} />

        <DataIntake checks={checks} onCheck={updateCheck} authorizationRecord={authorizationRecord} demoSessionId={demoSessionId} sourceMode={sourceMode} stagedOrders={stagedOrders} importErrors={importErrors} source={source} uploadTime={uploadTime} analysisTime={analysisTime} approvalStatus={approvalStatus} onFile={(file) => void importFile(file)} onLoadDemo={loadDemo} onDownloadCsv={() => void downloadDemoCsv(demoWorkOrders)} onDownloadXlsx={() => void downloadDemoXlsx(demoWorkOrders)} onDownloadErrors={() => downloadTextFile(`\ufeff${buildErrorCsv(importErrors)}`, 'CNC_早安廠長_匯入錯誤報告.csv', 'text/csv;charset=utf-8')} onRunAnalysis={runAnalysis} />

        <section className="stats-grid" aria-label="今日生產摘要">
          <StatCard label="今日工單數" value={number.format(stagedOrders.length)} hint={hasAnalysis ? `${analyzedOrders.filter((item) => item.已完成數量 >= item.訂單數量).length} 筆已完成` : '尚未分析'} icon={Wrench} tone="navy" />
          <StatCard label="逾期數" value={analysis.overdueCount} hint={hasAnalysis ? '需現場確認' : '尚未分析'} icon={CalendarClock} tone="red" />
          <StatCard label="缺料數" value={analysis.shortageCount} hint={hasAnalysis ? '含長交期物料' : '尚未分析'} icon={Boxes} tone="amber" />
          <StatCard label="高風險數" value={analysis.highRiskCount} hint={`風險分數 ≥ ${manufacturingOpsPack.thresholds.highRiskScore}`} icon={Siren} tone="purple" />
          <StatCard label="庫存金額" value={`${(analysis.inventoryTotal / 10_000).toFixed(0)} 萬`} hint="已分析工單合計" icon={CircleDollarSign} tone="blue" />
          <StatCard label="高負荷機台" value={analysis.overloadedMachines.length} hint={analysis.overloadedMachines.map((item) => item.machine).join('、') || '目前無'} icon={Gauge} tone="green" />
        </section>

        <section className="main-grid" id="priorities">
          <article className="panel priority-panel"><div className="panel-heading"><div><span className="section-kicker">TODAY'S FOCUS</span><h2>今日優先處理清單</h2></div><span className="count-chip">{analysis.priorities.length} 項建議</span></div><div className="priority-list">{analysis.priorities.map((order, index) => <div className="priority-item" key={order.工單號碼}><span className={`priority-rank ${index < 3 ? 'hot' : ''}`}>{String(index + 1).padStart(2, '0')}</span><div className="priority-copy"><div><strong>{order.工單號碼}</strong><span>{order.品名}</span></div><p>{order.suggestion}</p><RiskPills order={order} /></div><div className="risk-score"><strong>{order.riskScore}</strong><small>風險分</small></div></div>)}{!analysis.priorities.length && <div className="empty">載入資料並執行分析後，才會建立今日優先清單。</div>}</div></article>
          <aside className="panel insight-panel"><div className="insight-title"><span><Sparkles size={18} /></span><div><small>AI DAILY BRIEF</small><h2>今日行動建議</h2></div></div><p className="brief-lead">{hasAnalysis ? '優先處理逾期且缺料的工單，再確認高負荷機台是否影響三日內交期。' : '尚未執行分析，不建立管理建議或每日報告。'}</p><ol>{analysis.priorities.slice(0, 3).map((order) => <li key={order.工單號碼}><span>{order.工單號碼}</span>{order.suggestion}</li>)}</ol><div className="guardrail"><ShieldCheck size={20} /><div><strong>決策護欄已啟用</strong><p>不自動改排程、不建採購單、不寫入 MES／SAP；對外通知一律不執行。</p></div></div></aside>
        </section>

        <section className="panel report-actions" id="report-actions"><div><span className="section-kicker">REPORT DELIVERY</span><h2>每日報告與交付</h2><p>完成分析後即可下載或列印；上傳資料仍須先完成授權。所有檔案均在目前瀏覽器產生。</p></div><div><button disabled={!hasAnalysis} onClick={downloadReport}><FileDown size={16} />下載每日報告</button><button disabled={!hasAnalysis} onClick={exportAnomalies}><ArrowDownToLine size={16} />匯出異常工單 CSV</button><button disabled={!hasAnalysis} onClick={() => requireReport(() => window.print())}><Printer size={16} />列印每日報告</button><button className="danger-outline" onClick={resetAll}><Eraser size={16} />清除並恢復初始狀態</button></div></section>

        <section className="panel orders-panel" id="orders"><div className="panel-heading orders-heading"><div><span className="section-kicker">WORK ORDER MONITOR</span><h2>異常工單追蹤</h2></div><label className="search"><Search size={17} /><span className="sr-only">搜尋工單</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜尋工單、品號、品名或機台" /></label></div><div className="filters" aria-label="工單篩選">{filters.map((item) => <button className={filter === item ? 'active' : ''} onClick={() => { setFilter(item); setShowAll(false); }} key={item}>{item}</button>)}</div><div className="table-wrap"><table><thead><tr><th>工單／品項</th><th>進度</th><th>目前 → 下一製程</th><th>機台</th><th>預計完成</th><th>異常標記</th><th>風險</th></tr></thead><tbody>{visibleOrders.map((order) => <tr key={order.工單號碼}><td><strong>{order.工單號碼}</strong><small>{order.品號} · {order.品名}</small></td><td className="progress-cell"><div><span>{number.format(order.已完成數量)} / {number.format(order.訂單數量)}</span><b>{order.completionRate}%</b></div><Progress value={order.completionRate} /></td><td><span>{order.目前製程}</span><small className="next">→ {order.下一製程}</small></td><td><span className="machine-chip">{order.機台編號}</span></td><td><span>{order.預計完成日}</span><small className={order.daysToDue < 0 ? 'late' : ''}>{order.daysToDue < 0 ? `已逾 ${Math.abs(order.daysToDue)} 天` : order.daysToDue === 0 ? '今日到期' : `剩 ${order.daysToDue} 天`}</small></td><td><RiskPills order={order} /></td><td><span title={order.riskLevel} aria-label={`${order.riskLevel} ${order.riskScore} 分`} className={`score-dot ${order.riskScore >= manufacturingOpsPack.thresholds.highRiskScore ? 'high' : order.riskScore > 0 ? 'medium' : ''}`}>{order.riskScore}</span></td></tr>)}</tbody></table>{!visibleOrders.length && <div className="empty">尚無分析結果。</div>}</div>{filtered.length > 10 && <button className="show-more" onClick={() => setShowAll((value) => !value)}>{showAll ? '收合工單' : `顯示全部 ${filtered.length} 筆`} <ChevronRight size={16} /></button>}</section>

        <section className="lower-grid" id="machines"><article className="panel machine-panel"><div className="panel-heading"><div><span className="section-kicker">CAPACITY WATCH</span><h2>機台負荷</h2></div><span className="legend"><i />超過 100% 需人工檢視</span></div><div className="machine-list">{analysis.machineLoads.slice(0, 7).map((item) => <div className="machine-row" key={item.machine}><strong>{item.machine}</strong><div><span style={{ width: `${Math.min(100, item.loadPercent)}%` }} className={item.overloaded ? 'overloaded' : ''} /></div><b>{item.loadPercent}%</b><small>{item.orderCount} 張工單 · 餘 {number.format(item.remaining)} 件</small></div>)}{!analysis.machineLoads.length && <div className="empty">尚未執行分析。</div>}</div></article><article className="panel inventory-panel"><div className="panel-heading"><div><span className="section-kicker">INVENTORY WATCH</span><h2>高庫存金額</h2></div><PackageCheck size={23} /></div><div className="inventory-list">{analysis.orders.filter((item) => item.risks.includes('庫存異常')).sort((a, b) => b.庫存金額 - a.庫存金額).slice(0, 5).map((item) => <div key={item.工單號碼}><span><strong>{item.品名}</strong><small>{item.工單號碼}</small></span><b>{money.format(item.庫存金額)}</b></div>)}{!hasAnalysis && <div className="empty">尚未執行分析。</div>}</div></article></section>

        <ApprovalPanel priorities={analysis.priorities} approvalStatus={approvalStatus} onApprovalChange={setApprovalStatus} />
        <CommercialSection />

        <section className="panel open-source-panel" id="open-source"><ShieldCheck size={28} /><div><span className="section-kicker">OPEN SOURCE ATTRIBUTION</span><h2>開源來源與授權</h2><p>本專案衍生自 <a href="https://github.com/mars-tw/morning-operator" target="_blank" rel="noreferrer">Morning Operator／早安店長</a>，原始授權為 Apache License 2.0。本專案不是原作者官方產品，原作者未為 CNC 早安廠長背書。</p><p>完整內容請查看專案根目錄的 <code>LICENSE</code>、<code>NOTICE</code> 與 <code>ATTRIBUTION.md</code>。</p></div></section>

        <section className="safety-strip"><div><ShieldCheck size={25} /><span><strong>人工決策優先</strong><small>本範例工具不連接 MES、SAP、金流、Email 或 LINE</small></span></div><div className="safety-items">{manufacturingOpsPack.safeguards.map((item) => <span key={item}><CheckCircle2 size={14} />{item.replace('不得自動', '不自動').replace('必須', '須')}</span>)}</div></section>
      </main>
      <footer><span>manufacturing_ops · 公開範例版 · Apache License 2.0</span><span><a href="#open-source">來源／NOTICE／ATTRIBUTION</a> · 資料只在目前瀏覽器工作階段處理</span></footer>
    </div>
  );
}

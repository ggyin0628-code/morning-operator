import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle, ArrowDownToLine, BellRing, Boxes, CalendarClock, CheckCircle2,
  ChevronRight, CircleDollarSign, Factory, FileSpreadsheet, Gauge, Info, PackageCheck,
  RefreshCcw, Search, ShieldCheck, Siren, Sparkles, Upload, Wrench,
} from 'lucide-react';
import {
  analyzeWorkOrders, demoWorkOrders, downloadDemoCsv, manufacturingOpsPack,
  parseWorkOrderFile, type AnalyzedOrder, type RiskKind, type WorkOrder,
} from './manufacturing_ops';

type FilterKey = '全部' | RiskKind;

const money = new Intl.NumberFormat('zh-TW', { style: 'currency', currency: 'TWD', maximumFractionDigits: 0 });
const number = new Intl.NumberFormat('zh-TW');

const riskClass: Record<RiskKind, string> = {
  逾期: 'red', 可能延誤: 'amber', 缺料: 'red', 未成套: 'amber', 機台高負荷: 'purple', 庫存異常: 'blue', 長交期物料: 'purple',
};

function StatCard({ label, value, hint, icon: Icon, tone }: { label: string; value: string | number; hint: string; icon: typeof Factory; tone: string }) {
  return (
    <article className={`stat-card ${tone}`}>
      <div className="stat-icon"><Icon size={20} /></div>
      <div><span className="stat-label">{label}</span><strong>{value}</strong><small>{hint}</small></div>
    </article>
  );
}

function Progress({ value }: { value: number }) {
  return <div className="progress" aria-label={`完成 ${value}%`}><span style={{ width: `${value}%` }} /></div>;
}

function RiskPills({ order }: { order: AnalyzedOrder }) {
  if (!order.risks.length) return <span className="pill ok"><CheckCircle2 size={12} /> 正常</span>;
  return <div className="pill-row">{order.risks.slice(0, 3).map((risk) => <span className={`pill ${riskClass[risk]}`} key={risk}>{risk}</span>)}</div>;
}

export default function App() {
  const [orders, setOrders] = useState<WorkOrder[]>(demoWorkOrders);
  const [filter, setFilter] = useState<FilterKey>('全部');
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState('目前顯示內建 Demo 資料，所有分析皆為唯讀建議。');
  const [error, setError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const analysis = useMemo(() => analyzeWorkOrders(orders), [orders]);

  const filtered = useMemo(() => analysis.orders.filter((order) => {
    const matchFilter = filter === '全部' || order.risks.includes(filter);
    const q = query.toLowerCase().trim();
    const matchSearch = !q || [order.工單號碼, order.品號, order.品名, order.機台編號].some((value) => value.toLowerCase().includes(q));
    return matchFilter && matchSearch;
  }), [analysis.orders, filter, query]);

  const visibleOrders = showAll ? filtered : filtered.slice(0, 10);
  const todayLabel = new Intl.DateTimeFormat('zh-TW', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' }).format(new Date());

  async function importFile(file?: File) {
    if (!file) return;
    setError('');
    try {
      const parsed = await parseWorkOrderFile(file);
      setOrders(parsed);
      setFilter('全部');
      setMessage(`已在瀏覽器本機完成「${file.name}」分析，共 ${parsed.length} 筆工單；資料未上傳外部。`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '檔案解析失敗。');
    }
  }

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    void importFile(event.target.files?.[0]);
    event.target.value = '';
  }

  function restoreDemo() {
    setOrders(demoWorkOrders);
    setFilter('全部');
    setQuery('');
    setMessage('已恢復 24 筆繁體中文 Demo 工單。');
    setError('');
  }

  const filters: FilterKey[] = ['全部', '逾期', '可能延誤', '缺料', '未成套', '機台高負荷', '庫存異常', '長交期物料'];

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="CNC 早安廠長首頁">
          <span className="brand-mark"><Factory size={24} /></span>
          <span><strong>CNC 早安廠長</strong><small>AI 生產異常與缺料追蹤助手</small></span>
        </a>
        <nav><a href="#dashboard">營運總覽</a><a href="#orders">異常工單</a><a href="#machines">機台負荷</a></nav>
        <div className="top-actions"><span className="demo-badge"><span /> DEMO 模式</span><button className="icon-button" aria-label="通知"><BellRing size={19} /></button></div>
      </header>

      <main id="top">
        <section className="hero" id="dashboard">
          <div className="hero-copy">
            <div className="eyebrow"><Sparkles size={15} /> 每日異常摘要 · {todayLabel}</div>
            <h1>早安，廠長。<br /><span>今天先處理這 {analysis.priorities.length} 件事。</span></h1>
            <p>從工單進度、缺料、成套與機台負荷找出風險。系統只提供判讀與建議，所有排程、採購及通知均由人員決定。</p>
          </div>
          <div
            className={`upload-card ${isDragging ? 'dragging' : ''}`}
            onDragOver={(event) => { event.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(event) => { event.preventDefault(); setIsDragging(false); void importFile(event.dataTransfer.files[0]); }}
          >
            <div className="upload-icon"><FileSpreadsheet size={27} /></div>
            <div><strong>匯入今日工單</strong><span>Excel / CSV · 僅在本機瀏覽器分析</span></div>
            <button className="primary" onClick={() => inputRef.current?.click()}><Upload size={16} /> 選擇檔案</button>
            <input ref={inputRef} hidden type="file" accept=".csv,.xlsx,.xls" onChange={handleFile} />
            <button className="text-button" onClick={() => void downloadDemoCsv(demoWorkOrders)}><ArrowDownToLine size={15} /> 下載範例 CSV</button>
          </div>
        </section>

        {(message || error) && <div className={`notice ${error ? 'error' : ''}`} role="status">{error ? <AlertTriangle size={17} /> : <Info size={17} />}<span>{error || message}</span>{orders !== demoWorkOrders && <button onClick={restoreDemo}><RefreshCcw size={14} /> 恢復 Demo</button>}</div>}

        <section className="stats-grid" aria-label="今日生產摘要">
          <StatCard label="今日工單數" value={number.format(orders.length)} hint={`${orders.filter((item) => item.已完成數量 >= item.訂單數量).length} 筆已完成`} icon={Wrench} tone="navy" />
          <StatCard label="逾期數" value={analysis.overdueCount} hint="需現場確認" icon={CalendarClock} tone="red" />
          <StatCard label="缺料數" value={analysis.shortageCount} hint="含長交期物料" icon={Boxes} tone="amber" />
          <StatCard label="高風險數" value={analysis.highRiskCount} hint="風險分數 ≥ 55" icon={Siren} tone="purple" />
          <StatCard label="庫存金額" value={`${(analysis.inventoryTotal / 10_000).toFixed(0)} 萬`} hint="工單庫存合計" icon={CircleDollarSign} tone="blue" />
          <StatCard label="高負荷機台" value={analysis.overloadedMachines.length} hint={analysis.overloadedMachines.map((item) => item.machine).join('、') || '目前無'} icon={Gauge} tone="green" />
        </section>

        <section className="main-grid">
          <article className="panel priority-panel">
            <div className="panel-heading"><div><span className="section-kicker">TODAY'S FOCUS</span><h2>今日優先處理清單</h2></div><span className="count-chip">{analysis.priorities.length} 項建議</span></div>
            <div className="priority-list">
              {analysis.priorities.map((order, index) => (
                <div className="priority-item" key={order.工單號碼}>
                  <span className={`priority-rank ${index < 3 ? 'hot' : ''}`}>{String(index + 1).padStart(2, '0')}</span>
                  <div className="priority-copy"><div><strong>{order.工單號碼}</strong><span>{order.品名}</span></div><p>{order.suggestion}</p><RiskPills order={order} /></div>
                  <div className="risk-score"><strong>{order.riskScore}</strong><small>風險分</small></div>
                </div>
              ))}
            </div>
          </article>

          <aside className="panel insight-panel">
            <div className="insight-title"><span><Sparkles size={18} /></span><div><small>AI DAILY BRIEF</small><h2>今日行動建議</h2></div></div>
            <p className="brief-lead">優先處理逾期且缺料的工單，再確認高負荷機台是否影響三日內交期。</p>
            <ol>
              {analysis.priorities.slice(0, 3).map((order) => <li key={order.工單號碼}><span>{order.工單號碼}</span>{order.suggestion}</li>)}
            </ol>
            <div className="guardrail"><ShieldCheck size={20} /><div><strong>決策護欄已啟用</strong><p>不自動改排程、不建採購單、不寫入 MES / SAP；對外通知一律人工核准。</p></div></div>
          </aside>
        </section>

        <section className="panel orders-panel" id="orders">
          <div className="panel-heading orders-heading"><div><span className="section-kicker">WORK ORDER MONITOR</span><h2>異常工單追蹤</h2></div><div className="search"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜尋工單、品號、品名或機台" /></div></div>
          <div className="filters" aria-label="工單篩選">{filters.map((item) => <button className={filter === item ? 'active' : ''} onClick={() => { setFilter(item); setShowAll(false); }} key={item}>{item}</button>)}</div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>工單／品項</th><th>進度</th><th>目前 → 下一製程</th><th>機台</th><th>預計完成</th><th>異常標記</th><th>風險</th></tr></thead>
              <tbody>
                {visibleOrders.map((order) => (
                  <tr key={order.工單號碼}>
                    <td><strong>{order.工單號碼}</strong><small>{order.品號} · {order.品名}</small></td>
                    <td className="progress-cell"><div><span>{number.format(order.已完成數量)} / {number.format(order.訂單數量)}</span><b>{order.completionRate}%</b></div><Progress value={order.completionRate} /></td>
                    <td><span>{order.目前製程}</span><small className="next">→ {order.下一製程}</small></td>
                    <td><span className="machine-chip">{order.機台編號}</span></td>
                    <td><span>{order.預計完成日}</span><small className={order.daysToDue < 0 ? 'late' : ''}>{order.daysToDue < 0 ? `已逾 ${Math.abs(order.daysToDue)} 天` : order.daysToDue === 0 ? '今日到期' : `剩 ${order.daysToDue} 天`}</small></td>
                    <td><RiskPills order={order} /></td>
                    <td><span className={`score-dot ${order.riskScore >= 55 ? 'high' : order.riskScore > 0 ? 'medium' : ''}`}>{order.riskScore}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!visibleOrders.length && <div className="empty">沒有符合條件的工單。</div>}
          </div>
          {filtered.length > 10 && <button className="show-more" onClick={() => setShowAll((value) => !value)}>{showAll ? '收合工單' : `顯示全部 ${filtered.length} 筆`} <ChevronRight size={16} /></button>}
        </section>

        <section className="lower-grid" id="machines">
          <article className="panel machine-panel">
            <div className="panel-heading"><div><span className="section-kicker">CAPACITY WATCH</span><h2>機台負荷</h2></div><span className="legend"><i /> 超過 100% 需人工檢視</span></div>
            <div className="machine-list">
              {analysis.machineLoads.slice(0, 7).map((item) => (
                <div className="machine-row" key={item.machine}><strong>{item.machine}</strong><div><span style={{ width: `${Math.min(100, item.loadPercent)}%` }} className={item.overloaded ? 'overloaded' : ''} /></div><b>{item.loadPercent}%</b><small>{item.orderCount} 張工單 · 餘 {number.format(item.remaining)} 件</small></div>
              ))}
            </div>
          </article>
          <article className="panel inventory-panel">
            <div className="panel-heading"><div><span className="section-kicker">INVENTORY WATCH</span><h2>高庫存金額</h2></div><PackageCheck size={23} /></div>
            <div className="inventory-list">
              {analysis.orders.filter((item) => item.risks.includes('庫存異常')).sort((a, b) => b.庫存金額 - a.庫存金額).slice(0, 5).map((item) => (
                <div key={item.工單號碼}><span><strong>{item.品名}</strong><small>{item.工單號碼}</small></span><b>{money.format(item.庫存金額)}</b></div>
              ))}
            </div>
          </article>
        </section>

        <section className="safety-strip"><div><ShieldCheck size={25} /><span><strong>人工決策優先</strong><small>本 Demo 不連接 MES、SAP、金流、Email 或 LINE</small></span></div><div className="safety-items">{manufacturingOpsPack.safeguards.map((item) => <span key={item}><CheckCircle2 size={14} />{item.replace('不得自動', '不自動').replace('必須', '須')}</span>)}</div></section>
      </main>
      <footer><span>manufacturing_ops · Demo v0.1</span><span>資料只在目前瀏覽器工作階段處理</span></footer>
    </div>
  );
}

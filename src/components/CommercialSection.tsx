import { useMemo, useState, type FormEvent } from 'react';
import { BarChart3, CheckCircle2, ClipboardCheck } from 'lucide-react';
import { benefitDisclaimer, calculateBenefit, pricingDisclaimer } from '../manufacturing_ops';

const plans = [
  { name: '基礎版', price: 'NT$990／月', features: ['Excel／CSV 匯入', '生產異常分析', '每日報告'] },
  { name: '專業版', price: 'NT$2,990／月', features: ['多機台負荷', '缺料與未成套分析', '報表匯出'] },
  { name: '企業版', price: '專案報價', features: ['MES／SAP 串接評估', '客製規則', '多廠區'] },
] as const;

export function CommercialSection() {
  const [submitted, setSubmitted] = useState(false);
  const [inputs, setInputs] = useState({ dailyReportMinutes: 90, monthlyWorkDays: 22, hourlyLaborCost: 350, estimatedReductionPercent: 35 });
  const result = useMemo(() => calculateBenefit(inputs), [inputs]);
  const money = new Intl.NumberFormat('zh-TW', { style: 'currency', currency: 'TWD', maximumFractionDigits: 0 });

  function submitEvaluation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
  }

  return (
    <section className="commercial-grid" id="plans">
      <article className="panel plans-panel">
        <div className="panel-heading"><div><span className="section-kicker">COMMERCIAL DEMO</span><h2>導入方案</h2></div><ClipboardCheck size={24} /></div>
        <div className="plan-cards">{plans.map((plan) => <article key={plan.name}><span>示意方案</span><h3>{plan.name}</h3><strong>{plan.price}</strong><ul>{plan.features.map((feature) => <li key={feature}><CheckCircle2 size={14} />{feature}</li>)}</ul><p>{pricingDisclaimer}</p></article>)}</div>
      </article>

      <article className="panel evaluation-panel">
        <div className="panel-heading"><div><span className="section-kicker">LOCAL DEMO FORM</span><h2>申請 Demo 評估</h2></div></div>
        <p className="panel-intro">不收集姓名、Email、電話、公司名稱或真實客戶資料；送出內容只留在目前頁面，不傳送外部。</p>
        <form onSubmit={submitEvaluation}>
          <label>產業類型<select required defaultValue=""><option value="" disabled>請選擇</option><option>CNC 加工</option><option>機械裝配</option><option>金屬製造</option><option>其他製造</option></select></label>
          <label>每日工單數量區間<select required defaultValue=""><option value="" disabled>請選擇</option><option>1–50</option><option>51–200</option><option>201–500</option><option>500 以上</option></select></label>
          <label>使用的資料來源<select required defaultValue=""><option value="" disabled>請選擇</option><option>Excel／CSV</option><option>MES 匯出檔</option><option>SAP 匯出檔</option><option>人工報表</option></select></label>
          <label>最大問題<select required defaultValue=""><option value="" disabled>請選擇</option><option>逾期追蹤</option><option>缺料／成套</option><option>機台負荷</option><option>報表整理</option></select></label>
          <label>預計使用人數<select required defaultValue=""><option value="" disabled>請選擇</option><option>1–5</option><option>6–20</option><option>21–50</option><option>50 以上</option></select></label>
          <button className="primary" type="submit">送出 Demo 評估</button>
        </form>
        {submitted && <div className="form-success" role="status"><CheckCircle2 size={18} /><div><strong>Demo 評估已在本機完成</strong><span>沒有資料傳送到外部服務，也不會有人主動聯絡。</span></div></div>}
      </article>

      <article className="panel benefit-panel" id="benefit-calculator">
        <div className="panel-heading"><div><span className="section-kicker">BENEFIT ESTIMATE</span><h2>導入效益試算</h2></div><BarChart3 size={24} /></div>
        <div className="benefit-form">
          <label>每日整理報表時間（分鐘）<input aria-label="每日整理報表時間" type="number" min="0" value={inputs.dailyReportMinutes} onChange={(e) => setInputs({ ...inputs, dailyReportMinutes: Number(e.target.value) })} /></label>
          <label>每月工作日<input aria-label="每月工作日" type="number" min="0" max="31" value={inputs.monthlyWorkDays} onChange={(e) => setInputs({ ...inputs, monthlyWorkDays: Number(e.target.value) })} /></label>
          <label>每小時人工成本（NT$）<input aria-label="每小時人工成本" type="number" min="0" value={inputs.hourlyLaborCost} onChange={(e) => setInputs({ ...inputs, hourlyLaborCost: Number(e.target.value) })} /></label>
          <label>預估可降低人工整理比例（%）<input aria-label="預估降低比例" type="number" min="0" max="80" value={inputs.estimatedReductionPercent} onChange={(e) => setInputs({ ...inputs, estimatedReductionPercent: Number(e.target.value) })} /></label>
        </div>
        <div className="benefit-results"><div><span>每月現有人工時數</span><strong>{result.monthlyCurrentHours.toFixed(1)} 小時</strong></div><div><span>預估可減少工時區間</span><strong>{result.reducedHoursLow.toFixed(1)}–{result.reducedHoursHigh.toFixed(1)} 小時</strong></div><div><span>預估時間成本差異</span><strong>{money.format(result.costDifferenceLow)}–{money.format(result.costDifferenceHigh)}</strong></div><div><span>建議方案</span><strong>{result.suggestedPlan}</strong></div></div>
        <p className="benefit-disclaimer">{benefitDisclaimer}</p>
      </article>
    </section>
  );
}

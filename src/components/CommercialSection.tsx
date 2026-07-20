import { useMemo, useState, type FormEvent } from 'react';
import { BarChart3, CheckCircle2, ClipboardCheck } from 'lucide-react';
import { benefitDisclaimer, calculateBenefit, createIntroductionRecommendation, pricingDisclaimer, type IntroductionEvaluation } from '../manufacturing_ops';

const plans = [
  { name: '基礎版', price: 'NT$990／月', features: ['Excel／CSV 匯入', '生產異常分析', '每日報告'] },
  { name: '專業版', price: 'NT$2,990／月', features: ['多機台負荷', '缺料與未成套分析', '報表匯出'] },
  { name: '企業版', price: '專案報價', features: ['MES／SAP 串接評估', '客製規則', '多廠區'] },
] as const;

const evaluationFields = [
  { key: 'industry', label: '產業類型', options: ['CNC 加工', '機械裝配', '金屬製造', '其他製造'] },
  { key: 'dailyOrders', label: '每日工單數量區間', options: ['1–50', '51–200', '201–500', '500 以上'] },
  { key: 'dataSource', label: '使用的資料來源', options: ['Excel／CSV', 'MES 匯出檔', 'SAP 匯出檔', '人工報表'] },
  { key: 'mainProblem', label: '最大問題', options: ['逾期追蹤', '缺料／成套', '機台負荷', '報表整理'] },
  { key: 'userCount', label: '預計使用人數', options: ['1–5', '6–20', '21–50', '50 以上'] },
] as const;

const emptyEvaluation: IntroductionEvaluation = { industry: '', dailyOrders: '', dataSource: '', mainProblem: '', userCount: '' };

export function CommercialSection() {
  const [evaluation, setEvaluation] = useState<IntroductionEvaluation>(emptyEvaluation);
  const [recommendation, setRecommendation] = useState<ReturnType<typeof createIntroductionRecommendation> | null>(null);
  const [inputs, setInputs] = useState({ dailyReportMinutes: 90, monthlyWorkDays: 22, hourlyLaborCost: 350, estimatedReductionPercent: 35 });
  const result = useMemo(() => calculateBenefit(inputs), [inputs]);
  const number = new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 0 });
  const formatTwd = (value: number) => `NT$${number.format(Math.floor(value))}`;

  function submitEvaluation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRecommendation(createIntroductionRecommendation(evaluation));
  }

  return (
    <section className="commercial-grid" id="plans">
      <article className="panel plans-panel">
        <div className="panel-heading"><div><span className="section-kicker">INTRODUCTION OPTIONS</span><h2>導入方案</h2></div><ClipboardCheck size={24} /></div>
        <div className="plan-cards">{plans.map((plan) => <article key={plan.name}><span>示意方案</span><h3>{plan.name}</h3><strong>{plan.price}</strong><ul>{plan.features.map((feature) => <li key={feature}><CheckCircle2 size={14} />{feature}</li>)}</ul><p>{pricingDisclaimer}</p></article>)}</div>
      </article>

      <article className="panel evaluation-panel">
        <div className="panel-heading"><div><span className="section-kicker">LOCAL INTRODUCTION REVIEW</span><h2>導入需求評估</h2></div></div>
        <p className="panel-intro">依照工單規模、資料來源及主要管理問題，產生初步導入建議。資料只在目前瀏覽器處理，不會傳送或儲存。</p>
        <form onSubmit={submitEvaluation}>
          {evaluationFields.map((field) => <label key={field.key}>{field.label}<select required value={evaluation[field.key]} onChange={(event) => { setEvaluation({ ...evaluation, [field.key]: event.target.value }); setRecommendation(null); }}><option value="" disabled>請選擇</option>{field.options.map((option) => <option key={option}>{option}</option>)}</select></label>)}
          <button className="primary" type="submit">產生導入建議</button>
        </form>
        {recommendation && <div className="form-success recommendation-result" role="status"><CheckCircle2 size={18} /><div><strong>導入建議已產生</strong><span>本次結果僅供初步評估，未傳送或儲存任何資料。</span><dl><div><dt>建議方案</dt><dd>{recommendation.suggestedPlan}</dd></div><div><dt>工單規模摘要</dt><dd>{recommendation.orderScaleSummary}</dd></div><div><dt>資料來源摘要</dt><dd>{recommendation.dataSourceSummary}</dd></div><div><dt>核心問題</dt><dd>{recommendation.coreProblem}</dd></div><div><dt>建議第一階段導入方式</dt><dd>{recommendation.firstPhaseApproach}</dd></div></dl></div></div>}
      </article>

      <article className="panel benefit-panel" id="benefit-calculator">
        <div className="panel-heading"><div><span className="section-kicker">BENEFIT ESTIMATE</span><h2>導入效益試算</h2></div><BarChart3 size={24} /></div>
        <div className="benefit-form">
          <label>每日整理報表時間（分鐘）<input aria-label="每日整理報表時間" type="number" min="0" value={inputs.dailyReportMinutes} onChange={(e) => setInputs({ ...inputs, dailyReportMinutes: Number(e.target.value) })} /></label>
          <label>每月工作日<input aria-label="每月工作日" type="number" min="0" max="31" value={inputs.monthlyWorkDays} onChange={(e) => setInputs({ ...inputs, monthlyWorkDays: Number(e.target.value) })} /></label>
          <label>每小時人工成本（NT$）<input aria-label="每小時人工成本" type="number" min="0" value={inputs.hourlyLaborCost} onChange={(e) => setInputs({ ...inputs, hourlyLaborCost: Number(e.target.value) })} /></label>
          <label>預估可降低人工整理比例（%）<input aria-label="預估降低比例" type="number" min="0" max="80" value={inputs.estimatedReductionPercent} onChange={(e) => setInputs({ ...inputs, estimatedReductionPercent: Number(e.target.value) })} /></label>
        </div>
        <div className="benefit-results"><div><span>每月現有人工時數</span><strong>{result.monthlyCurrentHours.toFixed(1)} 小時</strong></div><div><span>預估可減少工時區間</span><strong>{result.reducedHoursLow.toFixed(1)}～{result.reducedHoursHigh.toFixed(1)} 小時</strong></div><div><span>每月預估時間成本差異</span><strong>{formatTwd(result.costDifferenceLow)}～{formatTwd(result.costDifferenceHigh)}／月</strong></div><div><span>建議導入方案</span><strong>{result.suggestedPlan}</strong></div></div>
        <p className="benefit-disclaimer">{benefitDisclaimer}</p>
      </article>
    </section>
  );
}

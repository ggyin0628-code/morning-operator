export interface BenefitInputs {
  dailyReportMinutes: number;
  monthlyWorkDays: number;
  hourlyLaborCost: number;
  estimatedReductionPercent: number;
}

export interface BenefitResult {
  monthlyCurrentHours: number;
  reducedHoursLow: number;
  reducedHoursHigh: number;
  costDifferenceLow: number;
  costDifferenceHigh: number;
  suggestedPlan: '基礎版' | '專業版' | '企業版';
}

export interface IntroductionEvaluation {
  industry: string;
  dailyOrders: string;
  dataSource: string;
  mainProblem: string;
  userCount: string;
}

export interface IntroductionRecommendation {
  suggestedPlan: '基礎版' | '專業版' | '企業版';
  orderScaleSummary: string;
  dataSourceSummary: string;
  coreProblem: string;
  firstPhaseApproach: string;
}

const finiteNonNegative = (value: number, maximum = Number.MAX_SAFE_INTEGER) =>
  Number.isFinite(value) ? Math.min(maximum, Math.max(0, value)) : 0;

export function calculateBenefit(inputs: BenefitInputs): BenefitResult {
  const dailyMinutes = finiteNonNegative(inputs.dailyReportMinutes, 1_440);
  const workDays = finiteNonNegative(inputs.monthlyWorkDays, 31);
  const hourlyCost = finiteNonNegative(inputs.hourlyLaborCost, 1_000_000);
  const reduction = finiteNonNegative(inputs.estimatedReductionPercent, 80) / 100;
  const monthlyCurrentHours = (dailyMinutes * workDays) / 60;
  const reducedHoursHigh = monthlyCurrentHours * reduction;
  const reducedHoursLow = reducedHoursHigh * 0.5;
  const suggestedPlan = dailyMinutes <= 60 ? '基礎版' : dailyMinutes <= 180 ? '專業版' : '企業版';
  return {
    monthlyCurrentHours,
    reducedHoursLow,
    reducedHoursHigh,
    costDifferenceLow: reducedHoursLow * hourlyCost,
    costDifferenceHigh: reducedHoursHigh * hourlyCost,
    suggestedPlan,
  };
}

export function createIntroductionRecommendation(inputs: IntroductionEvaluation): IntroductionRecommendation {
  const enterprise = inputs.dailyOrders === '500 以上' || inputs.userCount === '50 以上' || ['MES 匯出檔', 'SAP 匯出檔'].includes(inputs.dataSource);
  const professional = ['51–200', '201–500'].includes(inputs.dailyOrders) || ['缺料／成套', '機台負荷'].includes(inputs.mainProblem) || ['21–50'].includes(inputs.userCount);
  const suggestedPlan = enterprise ? '企業版' : professional ? '專業版' : '基礎版';
  const firstPhaseApproach = suggestedPlan === '企業版'
    ? '先完成欄位對照、權限與隔離測試環境盤點，再以單一廠區進行串接前試運轉。'
    : suggestedPlan === '專業版'
      ? '先選定一條主要產線，以去識別化匯出檔進行試運轉，驗證缺料、成套與機台負荷規則。'
      : '先以 Excel／CSV 範本進行單一班別試運轉，確認每日報告與異常欄位品質。';
  return {
    suggestedPlan,
    orderScaleSummary: `${inputs.industry}，每日 ${inputs.dailyOrders} 張工單，預計 ${inputs.userCount} 人使用。`,
    dataSourceSummary: `目前資料來源：${inputs.dataSource}。`,
    coreProblem: inputs.mainProblem,
    firstPhaseApproach,
  };
}

export const pricingDisclaimer = '以上為商業模式示意，並非正式報價或獲利保證。';
export const benefitDisclaimer = '此結果為初步試算，不代表實際節省或收益。實際成效需依試運轉資料重新驗證。';

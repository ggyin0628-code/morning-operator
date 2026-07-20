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

export const pricingDisclaimer = '以上為商業模式示意，並非正式報價或獲利保證。';
export const benefitDisclaimer = '此結果是試算，不是收益保證；實際成效需要試運轉驗證，不得將最高估計值當作保證。';

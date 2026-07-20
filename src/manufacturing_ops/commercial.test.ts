import { describe, expect, it } from 'vitest';
import { benefitDisclaimer, calculateBenefit, createIntroductionRecommendation, pricingDisclaimer } from './commercial';

describe('商業方案與效益試算', () => {
  it('回傳區間試算且上限不超過輸入比例', () => {
    const result = calculateBenefit({ dailyReportMinutes: 120, monthlyWorkDays: 20, hourlyLaborCost: 400, estimatedReductionPercent: 40 });
    expect(result.monthlyCurrentHours).toBe(40);
    expect(result.reducedHoursLow).toBe(8);
    expect(result.reducedHoursHigh).toBe(16);
    expect(result.costDifferenceHigh).toBe(6400);
    expect(result.suggestedPlan).toBe('專業版');
  });

  it('明確標示示意與非保證性邊界', () => {
    expect(pricingDisclaimer).toContain('並非正式報價');
    expect(pricingDisclaimer).toContain('並非');
    expect(benefitDisclaimer).toContain('不代表實際節省或收益');
    expect(benefitDisclaimer).toContain('試運轉資料重新驗證');
  });

  it('依工單規模、來源與問題產生導入方案建議', () => {
    const recommendation = createIntroductionRecommendation({
      industry: 'CNC 加工', dailyOrders: '201–500', dataSource: 'Excel／CSV', mainProblem: '缺料／成套', userCount: '21–50',
    });
    expect(recommendation.suggestedPlan).toBe('專業版');
    expect(recommendation.orderScaleSummary).toContain('201–500');
    expect(recommendation.dataSourceSummary).toContain('Excel／CSV');
    expect(recommendation.coreProblem).toBe('缺料／成套');
    expect(recommendation.firstPhaseApproach).toContain('試運轉');
  });

  it('負數、NaN 與 Infinity 不會產生無效或無限試算結果', () => {
    const result = calculateBenefit({ dailyReportMinutes: Number.POSITIVE_INFINITY, monthlyWorkDays: Number.NaN, hourlyLaborCost: -500, estimatedReductionPercent: Number.NEGATIVE_INFINITY });
    expect(Object.values(result).filter((value): value is number => typeof value === 'number').every(Number.isFinite)).toBe(true);
    expect(result.monthlyCurrentHours).toBe(0);
    expect(result.costDifferenceHigh).toBe(0);
  });
});

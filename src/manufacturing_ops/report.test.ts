import { describe, expect, it } from 'vitest';
import { analyzeWorkOrders } from './analysis';
import { demoWorkOrders } from './demoData';
import { buildAnomalyCsv, buildDailyReport, buildErrorCsv } from './report';

describe('每日報告與交付匯出', () => {
  const analysis = analyzeWorkOrders(demoWorkOrders, new Date());
  const metadata = {
    source: '內建範例資料', uploadTime: '2026-07-20 08:00', analysisTime: '2026-07-20 08:01', rulesVersion: 'manufacturing-ops-rules-v2.0',
    totalRows: 24, successRows: 24, failedRows: 0,
    authorization: { authorizationTime: '2026-07-20T00:01:00.000Z', demoSessionId: 'demo-test', authorizationVersion: 'CNC-DATA-AUTH-v1.0' as const, authorizationStatus: '已授權' as const },
    approvalStatus: '草稿' as const,
  };

  it('每日報告包含授權、核准與不執行原因', () => {
    const report = buildDailyReport(analysis, metadata);
    expect(report).toContain('每日生產異常報告');
    expect(report).toContain('已授權');
    expect(report).toContain('所需核准角色');
    expect(report).toContain('異常類型');
    expect(report).toContain('風險等級');
    expect(report).toContain('lang="zh-Hant"');
    expect(report).toContain('@page{size:landscape');
    expect(report).toContain('範例模式不執行');
    expect(report).toContain('不執行原因');
  });

  it('異常與錯誤 CSV 可建立', () => {
    expect(buildAnomalyCsv(analysis)).toContain('工單號碼');
    expect(buildAnomalyCsv(analysis)).toContain('判定原因');
    expect(buildAnomalyCsv(analysis)).toContain('是否可逆');
    expect(buildAnomalyCsv(analysis)).toContain('範例模式執行狀態');
    expect(buildErrorCsv([{ row: 3, orderId: 'MO-X', reason: '數量錯誤' }])).toContain('數量錯誤');
  });

  it('範例資料報告不需要正式授權紀錄', () => {
    const report = buildDailyReport(analysis, { ...metadata, authorization: null });
    expect(report).toContain('範例資料免正式授權');
  });

  it('匯出 CSV 會中和試算表公式注入字首', () => {
    expect(buildErrorCsv([{ row: 2, orderId: '=CMD()', reason: '+公式測試' }])).toContain("'=CMD()");
    expect(buildErrorCsv([{ row: 2, orderId: '=CMD()', reason: '+公式測試' }])).toContain("'+公式測試");
  });
});

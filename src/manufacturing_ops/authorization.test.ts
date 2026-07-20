import { describe, expect, it } from 'vitest';
import { authorizationRecordContainsPersonalData, createAuthorizationRecord, emptyAuthorizationChecks } from './authorization';

describe('資料授權閘門', () => {
  it('授權未全部勾選時禁止建立分析授權紀錄', () => {
    expect(() => createAuthorizationRecord(emptyAuthorizationChecks(), 'demo-test')).toThrow('全部四項');
  });

  it('全部授權後只建立最小化紀錄且不含個資', () => {
    const record = createAuthorizationRecord({ dataRights: true, noUnauthorizedPersonalData: true, demoOnly: true, advisoryOnly: true }, 'demo-test', new Date('2026-07-20T08:00:00Z'));
    expect(record).toEqual({ authorizationTime: '2026-07-20T08:00:00.000Z', demoSessionId: 'demo-test', authorizationVersion: 'CNC-DATA-AUTH-v1.0', authorizationStatus: '已授權' });
    expect(authorizationRecordContainsPersonalData(record)).toBe(false);
  });
});

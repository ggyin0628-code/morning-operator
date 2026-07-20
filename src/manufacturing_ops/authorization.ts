export const AUTHORIZATION_VERSION = 'CNC-DATA-AUTH-v1.0';

export const authorizationItems = [
  { id: 'dataRights', label: '我確認有權使用及分析本次上傳資料。' },
  { id: 'noUnauthorizedPersonalData', label: '資料不包含未經授權的客戶、員工或供應商個資。' },
  { id: 'demoOnly', label: '我了解本系統為 Demo，不會修改 MES、SAP 或正式生產資料。' },
  { id: 'advisoryOnly', label: '我了解分析結果是管理建議，不是自動生產指令。' },
] as const;

export type AuthorizationItemId = (typeof authorizationItems)[number]['id'];
export type AuthorizationChecks = Record<AuthorizationItemId, boolean>;

export interface AuthorizationRecord {
  authorizationTime: string;
  demoSessionId: string;
  authorizationVersion: typeof AUTHORIZATION_VERSION;
  authorizationStatus: '已授權';
}

export const emptyAuthorizationChecks = (): AuthorizationChecks => ({
  dataRights: false,
  noUnauthorizedPersonalData: false,
  demoOnly: false,
  advisoryOnly: false,
});

export const hasCompleteAuthorization = (checks: AuthorizationChecks) =>
  authorizationItems.every((item) => checks[item.id]);

export function createDemoSessionId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return `demo-${crypto.randomUUID()}`;
  return `demo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createAuthorizationRecord(
  checks: AuthorizationChecks,
  demoSessionId: string,
  now = new Date(),
): AuthorizationRecord {
  if (!hasCompleteAuthorization(checks)) throw new Error('請先完成全部四項資料授權確認，才能執行分析。');
  return {
    authorizationTime: now.toISOString(),
    demoSessionId,
    authorizationVersion: AUTHORIZATION_VERSION,
    authorizationStatus: '已授權',
  };
}

export const authorizationRecordContainsPersonalData = (record: AuthorizationRecord) => {
  const keys = Object.keys(record).map((key) => key.toLowerCase());
  return keys.some((key) => ['name', '姓名', 'phone', '電話', 'email', '身分證', 'company', '公司', 'customer', '客戶', 'employee', '員工', 'supplier', '供應商'].some((forbidden) => key.includes(forbidden)));
};

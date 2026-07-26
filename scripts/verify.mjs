import { readFile, stat } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';

const requiredFiles = [
  'dist/index.html', 'LICENSE', 'NOTICE', 'ATTRIBUTION.md',
  'src/manufacturing_ops/config.ts', 'src/manufacturing_ops/demoData.ts',
  'src/manufacturing_ops/analysis.ts', 'src/manufacturing_ops/fileParser.ts',
  'src/manufacturing_ops/authorization.ts', 'src/manufacturing_ops/approval.ts',
  'src/manufacturing_ops/report.ts', 'src/manufacturing_ops/commercial.ts',
  'src/manufacturing_ops/uploadLimits.ts', 'src/manufacturing_ops/uploadSecurity.test.ts',
  'docs/QUICK_START.zh-TW.md', 'docs/USER_GUIDE.zh-TW.md',
  'docs/ACCEPTANCE_CHECKLIST.zh-TW.md', 'docs/DATA_AUTHORIZATION.zh-TW.md',
  'docs/COMMERCIAL_BOUNDARIES.zh-TW.md', 'docs/DEMO_SCRIPT.zh-TW.md',
  'docs/SECURITY_UPLOAD_POLICY.zh-TW.md',
  'docs/assets/dashboard-demo.png', 'docs/assets/authorization-demo.png', 'docs/assets/commercial-plan-demo.png',
  'playwright.config.ts', 'tests/e2e/commercial-delivery.spec.ts',
  'vendor/xlsx-0.20.3.tgz', 'vendor/xlsx-0.20.3.sha256', 'vendor/README.md',
];

for (const file of requiredFiles) await stat(file);

const [license, notice, attribution, readme, config, demoData, app, dataIntake, teacherAcceptance, approvalPanel, commercialUi, commercialLogic, packageJson, gitignore, workflow, quickStart] = await Promise.all([
  readFile('LICENSE', 'utf8'), readFile('NOTICE', 'utf8'), readFile('ATTRIBUTION.md', 'utf8'),
  readFile('README.md', 'utf8'), readFile('src/manufacturing_ops/config.ts', 'utf8'),
  readFile('src/manufacturing_ops/demoData.ts', 'utf8'), readFile('src/App.tsx', 'utf8'),
  readFile('src/components/DataIntake.tsx', 'utf8'), readFile('src/components/TeacherAcceptance.tsx', 'utf8'),
  readFile('src/components/ApprovalPanel.tsx', 'utf8'),
  readFile('src/components/CommercialSection.tsx', 'utf8'), readFile('src/manufacturing_ops/commercial.ts', 'utf8'), readFile('package.json', 'utf8'),
  readFile('.gitignore', 'utf8'), readFile('.github/workflows/deploy-pages.yml', 'utf8'), readFile('docs/QUICK_START.zh-TW.md', 'utf8'),
]);

if (!license.includes('Apache License') || !license.includes('Version 2.0, January 2004') || license.length < 10_000) throw new Error('LICENSE 不是完整的 Apache License 2.0 原文。');
if (!notice.includes('Morning Operator / 早安店長') || !notice.includes('did not contain a NOTICE')) throw new Error('NOTICE 缺少上游歸屬或查核說明。');
for (const phrase of ['https://github.com/mars-tw/morning-operator', 'Apache License 2.0', '不是原作者的官方產品', '責任界線']) {
  if (!attribution.includes(phrase)) throw new Error(`ATTRIBUTION.md 缺少：${phrase}`);
}
if (!readme.includes('來源、授權與修改聲明')) throw new Error('README 缺少來源、授權與修改聲明。');
if (readme.includes('output/playwright')) throw new Error('README 不得引用 output/playwright 暫存圖片。');
if (/\/Users\/[^/]+/.test(`${readme}\n${quickStart}`)) throw new Error('公開文件包含本機使用者絕對路徑。');

for (const capability of ['reporting', 'document_ops', 'operations_alerts', 'scheduling']) {
  if (!config.includes(capability)) throw new Error(`缺少能力宣告：${capability}`);
}
for (const phrase of ["baseRisk: 'medium'", 'data_access', 'workflow_scope', 'schedule_change', 'outbound_message', 'production_delivery']) {
  if (!config.includes(phrase)) throw new Error(`產業包缺少風險或核准宣告：${phrase}`);
}
for (const safeguard of ['不得自動修改生產排程', '不得自動建立採購單', '不得自動修改 MES', '不得自動修改 SAP', '不得自動承諾客戶交期', '不得自動刪除或關閉工單', '不得自動寄 Email', '不得自動發 LINE']) {
  if (!config.includes(safeguard)) throw new Error(`缺少風險限制：${safeguard}`);
}

for (const ignored of ['node_modules/', 'dist/', '.pnpm-store/', '.playwright-cli/', '.DS_Store', '*.log', '.env', '.env.local', '.env.*.local', 'output/', 'test-results/', 'playwright-report/', 'coverage/']) {
  if (!gitignore.includes(ignored)) throw new Error(`.gitignore 缺少：${ignored}`);
}
const parsedPackageJson = JSON.parse(packageJson);
const declaredPnpmVersion = parsedPackageJson.packageManager?.match(/pnpm@([\d.]+)/)?.[1];
if (!declaredPnpmVersion || !quickStart.includes(`pnpm@${declaredPnpmVersion}`) || !readme.includes('playwright install chromium')) throw new Error('README／快速開始缺少宣告的 pnpm 或 Playwright Chromium 安裝方式。');
const packageManagerMajor = parsedPackageJson.packageManager?.match(/pnpm@(\d+)/)?.[1];
const workflowPnpmMajor = workflow.match(/version:\s*(\d+)/)?.[1];
if (!packageManagerMajor || packageManagerMajor !== workflowPnpmMajor) throw new Error('packageManager 與 GitHub Actions 的 pnpm major 不一致。');

const demoCount = (demoData.match(/order\('MO-/g) ?? []).length;
if (demoCount < 20) throw new Error(`範例工單只有 ${demoCount} 筆，至少需要 20 筆。`);

const uiSource = `${app}\n${dataIntake}\n${teacherAcceptance}\n${approvalPanel}\n${commercialUi}`;
for (const phrase of ['資料授權', '執行生產異常分析', '下載每日報告', '清除並恢復初始狀態', '快速體驗', '載入範例資料開始體驗', '導入需求評估', '產生導入建議', '開源來源與授權']) {
  if (!uiSource.includes(phrase)) throw new Error(`首頁缺少商用交付入口：${phrase}`);
}
for (const phrase of ['老師', '作業', '批改', '第二輪', '驗收用', '商用交付測試', '送出 Demo 評估']) {
  if (uiSource.includes(phrase)) throw new Error(`公開首頁含內部用語：${phrase}`);
}
if (/fetch\s*\(|XMLHttpRequest|https?:\/\/(?:api\.|checkout\.|line\.)/i.test(commercialUi)) throw new Error('商業方案或導入需求評估包含外部傳送／金流呼叫。');
if (!app.includes("sourceMode === 'upload' ? createAuthorizationRecord") || !app.includes("sourceMode === 'sample'")) throw new Error('範例／上傳資料的授權流程未明確分流。');
if (!commercialLogic.includes('並非正式報價或獲利保證')) throw new Error('方案頁缺少非正式報價／非保證聲明。');
if (!parsedPackageJson.scripts?.['test:e2e']) throw new Error('package.json 缺少 test:e2e。');

const expectedXlsxSpecifier = 'file:vendor/xlsx-0.20.3.tgz';
if (parsedPackageJson.dependencies?.xlsx !== expectedXlsxSpecifier) throw new Error(`xlsx 必須固定為 ${expectedXlsxSpecifier}。`);
if (packageJson.includes('"xlsx": "latest"')) throw new Error('package.json 仍包含 xlsx latest。');
const checksumRecord = (await readFile('vendor/xlsx-0.20.3.sha256', 'utf8')).trim().split(/\s+/)[0];
const actualChecksum = createHash('sha256').update(await readFile('vendor/xlsx-0.20.3.tgz')).digest('hex');
if (checksumRecord !== actualChecksum) throw new Error('xlsx 官方 tarball SHA-256 與紀錄不符。');
const tarPackage = JSON.parse(execFileSync('tar', ['-xOf', 'vendor/xlsx-0.20.3.tgz', 'package/package.json'], { encoding: 'utf8' }));
if (tarPackage.version !== '0.20.3') throw new Error('vendor tarball 內 xlsx 版本不是 0.20.3。');
const installedXlsx = JSON.parse(await readFile('node_modules/xlsx/package.json', 'utf8'));
if (installedXlsx.version !== '0.20.3') throw new Error('node_modules 實際 xlsx 版本不是 0.20.3。');
const lockfile = await readFile('pnpm-lock.yaml', 'utf8');
if (!lockfile.includes(expectedXlsxSpecifier) || lockfile.includes('xlsx@0.18.5') || /xlsx:\s*\n\s+specifier: latest/.test(lockfile)) throw new Error('pnpm-lock.yaml 的 xlsx 解析不安全。');

const markdownFiles = ['README.md', 'ATTRIBUTION.md', ...requiredFiles.filter((file) => file.endsWith('.md'))];
for (const markdownFile of new Set(markdownFiles)) {
  const content = await readFile(markdownFile, 'utf8');
  for (const match of content.matchAll(/!?\[[^\]]*\]\(([^)]+)\)/g)) {
    const target = match[1].split('#')[0];
    if (!target || /^(?:https?:|mailto:)/.test(target)) continue;
    await stat(path.resolve(path.dirname(markdownFile), decodeURIComponent(target)));
  }
}

console.log(`verify passed: ${requiredFiles.length} 個必要檔案、Apache-2.0 歸屬、4 項能力、8 項護欄、${demoCount} 筆範例工單、公開文案、商用交付與 E2E 入口`);

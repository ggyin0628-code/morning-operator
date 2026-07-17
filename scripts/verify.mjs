import { readFile, stat } from 'node:fs/promises';

const requiredFiles = [
  'dist/index.html',
  'src/manufacturing_ops/config.ts',
  'src/manufacturing_ops/demoData.ts',
  'src/manufacturing_ops/analysis.ts',
  'src/manufacturing_ops/fileParser.ts',
];

for (const file of requiredFiles) await stat(file);

const config = await readFile('src/manufacturing_ops/config.ts', 'utf8');
for (const capability of ['reporting', 'document_ops', 'operations_alerts', 'scheduling']) {
  if (!config.includes(capability)) throw new Error(`缺少能力宣告：${capability}`);
}
for (const safeguard of ['不得自動修改生產排程', '不得自動建立採購單', '不得自動修改 MES 或 SAP', '不得自動對客戶承諾交期', '所有對外通知必須人工核准']) {
  if (!config.includes(safeguard)) throw new Error(`缺少風險限制：${safeguard}`);
}

const demoData = await readFile('src/manufacturing_ops/demoData.ts', 'utf8');
const demoCount = (demoData.match(/order\('MO-/g) ?? []).length;
if (demoCount < 20) throw new Error(`Demo 工單只有 ${demoCount} 筆，至少需要 20 筆。`);

console.log(`verify passed: ${requiredFiles.length} 個必要檔案、4 項能力、5 項護欄、${demoCount} 筆 Demo 工單`);

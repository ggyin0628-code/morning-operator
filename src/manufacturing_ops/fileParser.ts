import { requiredHeaders, type RequiredHeader, type WorkOrder } from './types';

const numberFields = new Set<RequiredHeader>(['訂單數量', '已完成數量', '庫存金額']);
const dateFields = new Set<RequiredHeader>(['預計開始日', '預計完成日', '客戶交期']);

const normalizeDate = (value: unknown, parseSerial: (value: number) => { y: number; m: number; d: number } | null) => {
  if (typeof value === 'number') {
    const parsed = parseSerial(value);
    if (parsed) return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
  }
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) throw new Error(`無法辨識日期：${String(value)}`);
  return date.toISOString().slice(0, 10);
};

export async function parseWorkOrderFile(file: File): Promise<WorkOrder[]> {
  if (!/\.(csv|xlsx|xls)$/i.test(file.name)) throw new Error('僅支援 CSV、XLSX 或 XLS 檔案。');
  const XLSX = await import('xlsx');
  const isCsv = /\.csv$/i.test(file.name);
  const workbook = isCsv
    ? XLSX.read(await file.text(), { type: 'string', cellDates: false })
    : XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: false });
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!firstSheet) throw new Error('檔案內沒有可讀取的工作表。');
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });
  if (!rows.length) throw new Error('檔案沒有工單資料。');
  const missing = requiredHeaders.filter((header) => !(header in rows[0]));
  if (missing.length) throw new Error(`缺少必要欄位：${missing.join('、')}`);

  return rows.map((row, index) => {
    const normalized: Record<string, string | number> = {};
    for (const header of requiredHeaders) {
      const value = row[header];
      if (value === '' || value === null || value === undefined) throw new Error(`第 ${index + 2} 列「${header}」不可空白。`);
      if (numberFields.has(header)) {
        const numeric = Number(String(value).replace(/,/g, ''));
        if (!Number.isFinite(numeric) || numeric < 0) throw new Error(`第 ${index + 2} 列「${header}」必須是非負數字。`);
        normalized[header] = numeric;
      } else if (dateFields.has(header)) normalized[header] = normalizeDate(value, XLSX.SSF.parse_date_code);
      else normalized[header] = String(value).trim();
    }
    if (Number(normalized.已完成數量) > Number(normalized.訂單數量)) throw new Error(`第 ${index + 2} 列已完成數量不可大於訂單數量。`);
    return normalized as unknown as WorkOrder;
  });
}

export async function downloadDemoCsv(orders: WorkOrder[]) {
  const XLSX = await import('xlsx');
  const sheet = XLSX.utils.json_to_sheet(orders, { header: [...requiredHeaders] });
  const csv = XLSX.utils.sheet_to_csv(sheet);
  const blob = new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'CNC_早安廠長_Demo工單.csv';
  anchor.click();
  URL.revokeObjectURL(url);
}

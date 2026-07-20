import { requiredHeaders, type ImportError, type ImportResult, type RequiredHeader, type WorkOrder } from './types';

const numberFields = new Set<RequiredHeader>(['訂單數量', '已完成數量', '庫存金額']);
const dateFields = new Set<RequiredHeader>(['預計開始日', '預計完成日', '客戶交期']);

const normalizeHeader = (value: unknown) => String(value ?? '').replace(/^\ufeff/, '').trim();

const dateParts = (year: number, month: number, day: number) => {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
};

const normalizeDate = (value: unknown, parseSerial: (value: number) => { y: number; m: number; d: number } | null) => {
  if (typeof value === 'number') {
    const parsed = parseSerial(value);
    if (parsed) return dateParts(parsed.y, parsed.m, parsed.d) ?? (() => { throw new Error(`無法辨識日期：${value}`); })();
  }
  const text = String(value).trim();
  const matched = text.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/);
  const normalized = matched ? dateParts(Number(matched[1]), Number(matched[2]), Number(matched[3])) : null;
  if (!normalized) throw new Error(`無法辨識日期：${text}`);
  return normalized;
};

function normalizeStatus(header: RequiredHeader, value: unknown) {
  const text = String(value).trim();
  const key = text.toLocaleLowerCase('zh-TW').replace(/[\s_-]+/g, '');
  if (header === '缺料狀態') {
    if (['正常', '無缺料', '無', 'none', 'normal', 'ok'].includes(key)) return '正常';
    if (['longlead', 'longleadshortage', '長交期'].includes(key)) return '長交期缺料';
    if (['shortage', '缺料中', '短缺'].includes(key)) return '缺料';
  }
  if (header === '成套狀態') {
    if (['已成套', '齊套', 'complete', 'completed', 'ready'].includes(key)) return '已成套';
    if (['部分成套', '部分齊套', 'partial', 'partiallyready'].includes(key)) return '部分成套';
    if (['未成套', '未齊套', 'incomplete', 'notready'].includes(key)) return '未成套';
  }
  return text;
}

function normalizeRow(row: Record<string, unknown>, index: number, parseSerial: (value: number) => { y: number; m: number; d: number } | null) {
  const normalized: Record<string, string | number> = {};
  for (const header of requiredHeaders) {
    const value = row[header];
    if (value === '' || value === null || value === undefined) throw new Error(`「${header}」不可空白。`);
    if (typeof value === 'string' && value.trim().startsWith('=')) throw new Error(`「${header}」不得包含公式。`);
    if (numberFields.has(header)) {
      const numeric = Number(String(value).replace(/,/g, ''));
      if (!Number.isFinite(numeric) || numeric < 0) throw new Error(`「${header}」必須是非負數字。`);
      normalized[header] = numeric;
    } else if (dateFields.has(header)) normalized[header] = normalizeDate(value, parseSerial);
    else if (header === '缺料狀態' || header === '成套狀態') normalized[header] = normalizeStatus(header, value);
    else normalized[header] = String(value).trim();
  }
  if (Number(normalized.已完成數量) > Number(normalized.訂單數量)) throw new Error('已完成數量不可大於訂單數量。');
  if (!normalized.工單號碼) throw new Error(`第 ${index + 2} 列缺少工單號碼。`);
  return normalized as unknown as WorkOrder;
}

export async function parseWorkOrderFileDetailed(file: File): Promise<ImportResult> {
  if (!/\.(csv|xlsx|xls)$/i.test(file.name)) throw new Error('僅支援 CSV、XLSX 或 XLS 檔案。');
  const XLSX = await import('xlsx');
  const isCsv = /\.csv$/i.test(file.name);
  const workbook = isCsv
    ? XLSX.read(await file.text(), { type: 'string', cellDates: false, raw: true })
    : XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: false });
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!firstSheet) throw new Error('檔案內沒有可讀取的工作表。');
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(firstSheet, { header: 1, defval: '', blankrows: false, raw: true });
  if (matrix.length < 2) throw new Error('檔案沒有工單資料。');
  const formulaCell = Object.entries(firstSheet).find(([address, cell]) =>
    !address.startsWith('!') && typeof cell === 'object' && cell !== null && 'f' in cell,
  );
  if (formulaCell) return {
    validRows: [], totalRows: matrix.length - 1,
    errors: [{ row: XLSX.utils.decode_cell(formulaCell[0]).r + 1, orderId: '', reason: 'Demo 不接受公式儲存格；請先貼上為值再匯入。' }],
  };

  const headers = matrix[0].map(normalizeHeader);
  const duplicateHeader = headers.find((header, index) => header && headers.indexOf(header) !== index);
  if (duplicateHeader) return {
    validRows: [], totalRows: matrix.length - 1,
    errors: [{ row: 1, orderId: '', reason: `欄位名稱重複：${duplicateHeader}` }],
  };
  const missing = requiredHeaders.filter((header) => !headers.includes(header));
  if (missing.length) return {
    validRows: [],
    totalRows: matrix.length - 1,
    errors: [{ row: 1, orderId: '', reason: `缺少必要欄位：${missing.join('、')}` }],
  };

  const rows = matrix.slice(1).map((values) => Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ''])));

  const validRows: WorkOrder[] = [];
  const errors: ImportError[] = [];
  const seenOrderIds = new Set<string>();
  rows.forEach((row, index) => {
    try {
      const normalized = normalizeRow(row, index, XLSX.SSF.parse_date_code);
      const duplicateKey = normalized.工單號碼.toLocaleUpperCase('zh-TW');
      if (seenOrderIds.has(duplicateKey)) throw new Error(`工單號碼「${normalized.工單號碼}」重複。`);
      seenOrderIds.add(duplicateKey);
      validRows.push(normalized);
    } catch (caught) {
      errors.push({
        row: index + 2,
        orderId: String(row.工單號碼 ?? ''),
        reason: caught instanceof Error ? caught.message : '未知的資料格式錯誤。',
      });
    }
  });
  return { validRows, errors, totalRows: rows.length };
}

export async function parseWorkOrderFile(file: File): Promise<WorkOrder[]> {
  const result = await parseWorkOrderFileDetailed(file);
  if (result.errors.length) throw new Error(`第 ${result.errors[0].row} 列：${result.errors[0].reason}`);
  return result.validRows;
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

export async function downloadDemoXlsx(orders: WorkOrder[]) {
  const XLSX = await import('xlsx');
  const sheet = XLSX.utils.json_to_sheet(orders, { header: [...requiredHeaders] });
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, 'Demo工單');
  XLSX.writeFile(workbook, 'CNC_早安廠長_Demo工單.xlsx');
}

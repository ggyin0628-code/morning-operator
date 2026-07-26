import { requiredHeaders, type ImportError, type ImportResult, type RequiredHeader, type WorkOrder } from './types';
import { supportedUploadExtensions, unsupportedSpreadsheetExtensions, uploadLimitLabels, uploadLimits } from './uploadLimits';

const numberFields = new Set<RequiredHeader>(['訂單數量', '已完成數量', '庫存金額']);
const dateFields = new Set<RequiredHeader>(['預計開始日', '預計完成日', '客戶交期']);
const knownIncompatibleMimeTypes = new Set(['text/html', 'application/xhtml+xml', 'application/xml', 'text/xml']);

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

export type SupportedUploadExtension = (typeof supportedUploadExtensions)[number];

export function validateUploadFileBeforeRead(file: File): SupportedUploadExtension {
  if (!file || typeof file.name !== 'string' || typeof file.size !== 'number' || !Number.isFinite(file.size)) {
    throw new Error('請選擇有效的檔案。');
  }
  if (file.size === 0) throw new Error('檔案不可為空白。');
  if (file.size > uploadLimits.maxFileBytes) throw new Error(`檔案超過 ${uploadLimitLabels.maxFileSize} 上限，請縮小後重新上傳。`);
  if (file.name.includes('\0')) throw new Error('檔名包含不允許的 NUL 字元。');
  if (Array.from(file.name).length > uploadLimits.maxFilenameCharacters) {
    throw new Error(`檔名過長，最多允許 ${uploadLimits.maxFilenameCharacters} 個字元。`);
  }

  const lowerName = file.name.toLocaleLowerCase('en-US');
  const extension = lowerName.match(/\.([^.]+)$/)?.[1] ?? '';
  if ((unsupportedSpreadsheetExtensions as readonly string[]).includes(extension)) {
    throw new Error('不支援 XLS、XLSM 或 XLSB 格式。');
  }
  const stemSegments = lowerName.split('.').slice(0, -1);
  if (stemSegments.some((segment) => (unsupportedSpreadsheetExtensions as readonly string[]).includes(segment))) {
    throw new Error('不支援以雙重副檔名包裝的 XLS、XLSM 或 XLSB 檔案。');
  }
  if (!(supportedUploadExtensions as readonly string[]).includes(extension)) throw new Error('僅支援 CSV 或 XLSX 檔案。');
  if (file.type && knownIncompatibleMimeTypes.has(file.type.toLocaleLowerCase('en-US'))) throw new Error('檔案格式與副檔名不符。');
  return extension as SupportedUploadExtension;
}

function inspectCsvText(text: string) {
  if (text.includes('\0')) throw new Error('檔案包含不允許的 NUL 字元。');
  const csv = text.replace(/^\ufeff/, '');
  if (!csv.trim()) throw new Error('檔案不可為空白。');

  let inQuotes = false;
  let recordCharacters = 0;
  let recordColumns = 1;
  let recordHasContent = false;
  let recordCount = 0;

  const finishRecord = () => {
    if (!recordHasContent) return;
    recordCount += 1;
    if (recordCount > uploadLimits.maxRows + 1) throw new Error(`資料超過 ${uploadLimits.maxRows.toLocaleString('en-US')} 筆上限。`);
    recordCharacters = 0;
    recordColumns = 1;
    recordHasContent = false;
  };

  for (let index = 0; index < csv.length; index += 1) {
    const character = csv[index];
    if (character === '"') {
      recordHasContent = true;
      recordCharacters += 1;
      if (inQuotes && csv[index + 1] === '"') {
        recordCharacters += 1;
        index += 1;
      } else inQuotes = !inQuotes;
    } else if (!inQuotes && character === ',') {
      recordHasContent = true;
      recordCharacters += 1;
      recordColumns += 1;
      if (recordColumns > uploadLimits.maxColumns) throw new Error(`資料超過 ${uploadLimits.maxColumns} 欄上限。`);
    } else if (!inQuotes && (character === '\n' || character === '\r')) {
      if (character === '\r' && csv[index + 1] === '\n') index += 1;
      finishRecord();
    } else {
      recordHasContent = true;
      recordCharacters += 1;
    }
    if (recordCharacters > uploadLimits.maxCsvLineCharacters) {
      throw new Error(`CSV 單列超過 ${uploadLimits.maxCsvLineCharacters.toLocaleString('en-US')} 個字元上限。`);
    }
  }
  if (inQuotes) throw new Error('CSV 引號格式不完整，請修正後重新上傳。');
  finishRecord();
  if (recordCount < 2) throw new Error('檔案只有標題列，沒有工單資料。');
}

const startsWithBytes = (bytes: Uint8Array, signature: readonly number[]) => signature.every((value, index) => bytes[index] === value);

function containsAscii(bytes: Uint8Array, needle: string) {
  const target = Array.from(needle.toLocaleLowerCase('en-US'), (character) => character.charCodeAt(0));
  outer: for (let index = 0; index <= bytes.length - target.length; index += 1) {
    for (let offset = 0; offset < target.length; offset += 1) {
      const value = bytes[index + offset];
      const lower = value >= 65 && value <= 90 ? value + 32 : value;
      if (lower !== target[offset]) continue outer;
    }
    return true;
  }
  return false;
}

function inspectXlsxContainer(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  const oleSignature = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1] as const;
  if (startsWithBytes(bytes, oleSignature)) throw new Error('不支援 XLS、XLSM 或 XLSB 格式。');
  const isZip = startsWithBytes(bytes, [0x50, 0x4b, 0x03, 0x04])
    || startsWithBytes(bytes, [0x50, 0x4b, 0x05, 0x06])
    || startsWithBytes(bytes, [0x50, 0x4b, 0x07, 0x08]);
  if (!isZip) throw new Error('檔案格式與副檔名不符。');
  if (containsAscii(bytes, 'vbaproject.bin')) throw new Error('不接受含巨集的活頁簿。');
  if (containsAscii(bytes, 'encryptedpackage') || containsAscii(bytes, 'encryptioninfo')) throw new Error('不支援加密或密碼保護活頁簿。');
  if (containsAscii(bytes, 'xl/externallinks/')) throw new Error('不接受含外部資料連結的活頁簿。');
}

const effectiveColumnCount = (row: unknown[]) => {
  let end = row.length;
  while (end > 0 && (row[end - 1] === '' || row[end - 1] === null || row[end - 1] === undefined)) end -= 1;
  return end;
};

export function validateWorkbookSheetCount(sheetNames: readonly string[]) {
  if (sheetNames.length === 0) throw new Error('工作簿沒有可讀取的工作表。');
  if (sheetNames.length > uploadLimits.maxSheets) {
    throw new Error(`工作簿共有 ${sheetNames.length} 張工作表，只允許 ${uploadLimits.maxSheets} 張。`);
  }
}

export async function parseWorkOrderFileDetailed(file: File): Promise<ImportResult> {
  const extension = validateUploadFileBeforeRead(file);
  const XLSX = await import('xlsx');
  let workbook: ReturnType<typeof XLSX.read>;
  try {
    if (extension === 'csv') {
      const text = await file.text();
      inspectCsvText(text);
      workbook = XLSX.read(text, {
        type: 'string', cellDates: false, cellFormula: true, cellHTML: false, cellStyles: false,
        bookDeps: false, bookFiles: false, bookVBA: false, raw: true, sheetRows: uploadLimits.maxRows + 2,
      });
    } else {
      const buffer = await file.arrayBuffer();
      inspectXlsxContainer(buffer);
      workbook = XLSX.read(buffer, {
        type: 'array', cellDates: false, cellFormula: true, cellHTML: false, cellStyles: false,
        bookDeps: false, bookFiles: false, bookVBA: false, raw: true, sheetRows: uploadLimits.maxRows + 2,
      });
    }
  } catch (caught) {
    if (caught instanceof Error && /^(檔案|資料|CSV|不支援|不接受)/.test(caught.message)) throw caught;
    throw new Error(extension === 'xlsx' ? '檔案不是有效的 XLSX 活頁簿，請重新匯出後再上傳。' : 'CSV 檔案格式無法解析，請修正後重新上傳。');
  }

  validateWorkbookSheetCount(workbook.SheetNames);
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!firstSheet) throw new Error('工作簿沒有可讀取的工作表。');

  const fullReference = firstSheet['!fullref'];
  if (fullReference) {
    try {
      const range = XLSX.utils.decode_range(fullReference);
      const originalDataRows = Math.max(0, range.e.r - range.s.r);
      if (originalDataRows > uploadLimits.maxRows) throw new Error(`資料共有 ${originalDataRows.toLocaleString('en-US')} 筆，超過 ${uploadLimits.maxRows.toLocaleString('en-US')} 筆上限。`);
    } catch (caught) {
      if (caught instanceof Error && caught.message.startsWith('資料共有')) throw caught;
      throw new Error('檔案不是有效的 XLSX 活頁簿，請重新匯出後再上傳。');
    }
  }

  const formulaCell = Object.entries(firstSheet).find(([address, cell]) =>
    !address.startsWith('!') && typeof cell === 'object' && cell !== null && 'f' in cell,
  );
  if (formulaCell) throw new Error('不接受公式儲存格，請先貼上為值後再匯入。');

  const matrix = XLSX.utils.sheet_to_json<unknown[]>(firstSheet, { header: 1, defval: '', blankrows: false, raw: true });
  if (matrix.length < 2) throw new Error('檔案只有標題列，沒有工單資料。');
  const totalRows = matrix.length - 1;
  if (totalRows > uploadLimits.maxRows) throw new Error(`資料共有 ${totalRows.toLocaleString('en-US')} 筆，超過 ${uploadLimits.maxRows.toLocaleString('en-US')} 筆上限。`);

  const columnCount = matrix.reduce((maximum, row) => Math.max(maximum, effectiveColumnCount(row)), 0);
  if (columnCount > uploadLimits.maxColumns) throw new Error(`資料共有 ${columnCount} 欄，超過 ${uploadLimits.maxColumns} 欄上限。`);

  const headers = matrix[0].map(normalizeHeader);
  for (let rowIndex = 0; rowIndex < matrix.length; rowIndex += 1) {
    for (let columnIndex = 0; columnIndex < matrix[rowIndex].length; columnIndex += 1) {
      const value = matrix[rowIndex][columnIndex];
      if (typeof value !== 'string' || value.length <= uploadLimits.maxCellCharacters) continue;
      const columnName = headers[columnIndex] || `第 ${columnIndex + 1} 欄`;
      throw new Error(`第 ${rowIndex + 1} 列「${columnName}」共有 ${value.length} 個字元，超過 ${uploadLimits.maxCellCharacters} 個字元上限。`);
    }
  }

  const duplicateHeader = headers.find((header, index) => header && headers.indexOf(header) !== index);
  if (duplicateHeader) return {
    validRows: [], totalRows,
    errors: [{ row: 1, orderId: '', reason: `欄位名稱重複：${duplicateHeader}` }],
  };
  const missing = requiredHeaders.filter((header) => !headers.includes(header));
  if (missing.length) return {
    validRows: [], totalRows,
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
  anchor.download = 'CNC_早安廠長_範例工單.csv';
  anchor.click();
  URL.revokeObjectURL(url);
}

export async function downloadDemoXlsx(orders: WorkOrder[]) {
  const XLSX = await import('xlsx');
  const sheet = XLSX.utils.json_to_sheet(orders, { header: [...requiredHeaders] });
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, '範例工單');
  XLSX.writeFile(workbook, 'CNC_早安廠長_範例工單.xlsx');
}

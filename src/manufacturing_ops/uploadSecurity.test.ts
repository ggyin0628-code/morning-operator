import { describe, expect, it, vi } from 'vitest';
import * as XLSX from 'xlsx';
import { parseWorkOrderFile, parseWorkOrderFileDetailed, validateUploadFileBeforeRead, validateWorkbookSheetCount } from './fileParser';
import { requiredHeaders } from './types';
import { uploadLimits } from './uploadLimits';

const encoder = new TextEncoder();

const csvFile = (name: string, content: string, overrides: Partial<File> = {}) => ({
  name,
  size: encoder.encode(content).byteLength,
  type: 'text/csv',
  text: async () => content,
  ...overrides,
} as File);

const binaryFile = (name: string, content: Uint8Array | ArrayBuffer, overrides: Partial<File> = {}) => {
  const bytes = content instanceof Uint8Array ? content : new Uint8Array(content);
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return {
    name,
    size: bytes.byteLength,
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    arrayBuffer: async () => buffer,
    ...overrides,
  } as File;
};

const validValues = (id: string, productName = '安全測試零件') => [
  id, 'P-SEC', productName, 10, 1, '2026-07-15', '2026-07-20', '車削', '研磨', '正常', '已成套', 'MC-SEC', 1000, '2026-07-22',
];

const csvWithRows = (count: number, extraColumns = 0, productName = '安全測試零件') => {
  const extraHeaders = Array.from({ length: extraColumns }, (_, index) => `額外欄位${index + 1}`);
  const header = [...requiredHeaders, ...extraHeaders].join(',');
  const extras = Array.from({ length: extraColumns }, () => '值');
  const rows = Array.from({ length: count }, (_, index) => [...validValues(`SEC-${index + 1}`, productName), ...extras].join(','));
  return [header, ...rows].join('\n');
};

const workbookFile = (name: string, sheets: Array<{ name: string; rows: unknown[][] }>) => {
  const workbook = XLSX.utils.book_new();
  for (const entry of sheets) XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(entry.rows), entry.name);
  return binaryFile(name, XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }));
};

describe('上傳解析前安全限制', () => {
  it('拒絕空檔案且不呼叫讀取方法', async () => {
    const text = vi.fn(async () => '');
    const file = { name: 'empty.csv', size: 0, type: 'text/csv', text } as unknown as File;
    await expect(parseWorkOrderFileDetailed(file)).rejects.toThrow('檔案不可為空白');
    expect(text).not.toHaveBeenCalled();
  });

  it('1 byte 檔案通過大小前置檢查但仍由內容驗證拒絕', async () => {
    const file = csvFile('one.csv', 'a');
    expect(validateUploadFileBeforeRead(file)).toBe('csv');
    await expect(parseWorkOrderFileDetailed(file)).rejects.toThrow('只有標題列');
  });

  it('接受剛好 5 MiB 並在超過 1 byte 時於讀取前拒絕', async () => {
    const accepted = { name: 'limit.csv', size: uploadLimits.maxFileBytes, type: 'text/csv' } as File;
    expect(validateUploadFileBeforeRead(accepted)).toBe('csv');
    const text = vi.fn(async () => '不應讀取');
    const rejected = { name: 'too-large.csv', size: uploadLimits.maxFileBytes + 1, type: 'text/csv', text } as unknown as File;
    await expect(parseWorkOrderFileDetailed(rejected)).rejects.toThrow('超過 5 MiB');
    expect(text).not.toHaveBeenCalled();
  });

  it('接受 120 字元檔名並拒絕 121 字元檔名', () => {
    const accepted = { name: `${'a'.repeat(116)}.csv`, size: 1, type: 'text/csv' } as File;
    const rejected = { name: `${'a'.repeat(117)}.csv`, size: 1, type: 'text/csv' } as File;
    expect(validateUploadFileBeforeRead(accepted)).toBe('csv');
    expect(() => validateUploadFileBeforeRead(rejected)).toThrow('最多允許 120 個字元');
  });

  it.each([
    ['legacy.xls', '不支援 XLS、XLSM 或 XLSB'],
    ['macro.xlsm', '不支援 XLS、XLSM 或 XLSB'],
    ['binary.xlsb', '不支援 XLS、XLSM 或 XLSB'],
    ['archive.ods', '僅支援 CSV 或 XLSX'],
    ['report.xls.csv', '雙重副檔名'],
  ])('拒絕不支援格式 %s', (name, message) => {
    expect(() => validateUploadFileBeforeRead({ name, size: 1, type: '' } as File)).toThrow(message);
  });

  it('副檔名不分大小寫並以副檔名而非 MIME 作主要判斷', () => {
    expect(validateUploadFileBeforeRead({ name: 'REPORT.CSV', size: 1, type: '' } as File)).toBe('csv');
    expect(validateUploadFileBeforeRead({ name: 'REPORT.XLSX', size: 4, type: 'application/octet-stream' } as File)).toBe('xlsx');
    expect(() => validateUploadFileBeforeRead({ name: 'report.xlsx', size: 4, type: 'text/html' } as File)).toThrow('格式與副檔名不符');
  });

  it('拒絕 CSV NUL byte 與極端長單列', async () => {
    await expect(parseWorkOrderFileDetailed(csvFile('nul.csv', `${csvWithRows(1)}\0`))).rejects.toThrow('NUL');
    const longCsv = `${requiredHeaders.join(',')}\n${'x'.repeat(uploadLimits.maxCsvLineCharacters + 1)}`;
    await expect(parseWorkOrderFileDetailed(csvFile('long.csv', longCsv))).rejects.toThrow('CSV 單列超過');
  });

  it('CSV 引號內逗號、換行與跳脫雙引號不會被誤判欄列', async () => {
    const values = validValues('QUOTED-1');
    values[2] = '含逗號,換行\n與"引號"零件';
    const escaped = values.map((value) => typeof value === 'string' && /[,"\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value).join(',');
    const rows = await parseWorkOrderFile(csvFile('quoted.csv', `${requiredHeaders.join(',')}\r\n${escaped}`));
    expect(rows[0].品名).toBe('含逗號,換行\n與"引號"零件');
  });
});

describe('XLSX 容器與工作簿安全限制', () => {
  it('拒絕假 ZIP、OLE 與純文字偽裝 XLSX，且不洩漏內部錯誤', async () => {
    const fakeZip = binaryFile('fake.xlsx', new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3, 4]));
    await expect(parseWorkOrderFileDetailed(fakeZip)).rejects.toThrow('不是有效的 XLSX 活頁簿');
    const ole = binaryFile('ole.xlsx', new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
    await expect(parseWorkOrderFileDetailed(ole)).rejects.toThrow('不支援 XLS、XLSM 或 XLSB');
    await expect(parseWorkOrderFileDetailed(binaryFile('html.xlsx', encoder.encode('<html>not xlsx</html>')))).rejects.toThrow('格式與副檔名不符');
    try {
      await parseWorkOrderFileDetailed(fakeZip);
    } catch (caught) {
      expect((caught as Error).message).not.toMatch(/node_modules|stack|\/Users\//);
    }
  });

  it('拒絕可辨識的巨集、加密與外部連結 ZIP 項目', async () => {
    for (const marker of ['xl/vbaProject.bin', 'EncryptedPackage', 'xl/externalLinks/externalLink1.xml']) {
      const bytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04, ...encoder.encode(marker)]);
      await expect(parseWorkOrderFileDetailed(binaryFile('marker.xlsx', bytes))).rejects.toThrow(/巨集|加密|外部資料連結/);
    }
  });

  it('工作表數量 0、1、2 的邊界明確', () => {
    expect(() => validateWorkbookSheetCount([])).toThrow('沒有可讀取的工作表');
    expect(() => validateWorkbookSheetCount(['工單'])).not.toThrow();
    expect(() => validateWorkbookSheetCount(['工單', '隱藏資料'])).toThrow('共有 2 張工作表，只允許 1 張');
  });

  it('解析後拒絕兩張工作表', async () => {
    const rows = [[...requiredHeaders], validValues('SHEET-1')];
    await expect(parseWorkOrderFileDetailed(workbookFile('two.xlsx', [{ name: '工單', rows }, { name: '第二張', rows }]))).rejects.toThrow('共有 2 張工作表');
  });

  it('接受 5,000 筆並拒絕 5,001 筆，不靜默截斷', async () => {
    const accepted = await parseWorkOrderFileDetailed(csvFile('5000.csv', csvWithRows(uploadLimits.maxRows)));
    expect(accepted.totalRows).toBe(uploadLimits.maxRows);
    expect(accepted.validRows).toHaveLength(uploadLimits.maxRows);
    await expect(parseWorkOrderFileDetailed(csvFile('5001.csv', csvWithRows(uploadLimits.maxRows + 1)))).rejects.toThrow('超過 5,000 筆上限');
  });

  it('接受 30 欄並拒絕 31 欄', async () => {
    const accepted = await parseWorkOrderFileDetailed(csvFile('30.csv', csvWithRows(1, uploadLimits.maxColumns - requiredHeaders.length)));
    expect(accepted.validRows).toHaveLength(1);
    await expect(parseWorkOrderFileDetailed(csvFile('31.csv', csvWithRows(1, uploadLimits.maxColumns + 1 - requiredHeaders.length)))).rejects.toThrow('超過 30 欄上限');
  });

  it('接受 500 字元儲存格並拒絕 501 字元且指出列與欄位', async () => {
    const accepted = await parseWorkOrderFileDetailed(csvFile('500-char.csv', csvWithRows(1, 0, '字'.repeat(uploadLimits.maxCellCharacters))));
    expect(accepted.validRows[0].品名).toHaveLength(uploadLimits.maxCellCharacters);
    await expect(parseWorkOrderFileDetailed(csvFile('501-char.csv', csvWithRows(1, 0, '字'.repeat(uploadLimits.maxCellCharacters + 1)))))
      .rejects.toThrow('第 2 列「品名」共有 501 個字元，超過 500 個字元上限');
  });

  it('拒絕 SheetJS formula 欄位而不是只檢查顯示值', async () => {
    const rows = [[...requiredHeaders], validValues('FORMULA-SEC')];
    const workbook = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet(rows);
    sheet.D2 = { t: 'n', f: '5+5', v: 10 };
    XLSX.utils.book_append_sheet(workbook, sheet, '工單');
    const file = binaryFile('formula.xlsx', XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }));
    await expect(parseWorkOrderFileDetailed(file)).rejects.toThrow('不接受公式儲存格');
  });
});

export const uploadLimits = {
  maxFileBytes: 5 * 1024 * 1024,
  maxRows: 5_000,
  maxColumns: 30,
  maxSheets: 1,
  maxCellCharacters: 500,
  maxFilenameCharacters: 120,
  maxCsvLineCharacters: 10_000,
} as const;

export const supportedUploadExtensions = ['csv', 'xlsx'] as const;
export const unsupportedSpreadsheetExtensions = ['xls', 'xlsm', 'xlsb'] as const;

export const uploadLimitLabels = {
  maxFileSize: '5 MiB',
  supportedFormats: 'CSV／XLSX',
} as const;

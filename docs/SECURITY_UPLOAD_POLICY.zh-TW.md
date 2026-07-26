# CNC 早安廠長｜試算表上傳安全政策

## 套件與供應鏈

本專案使用 SheetJS Community Edition `0.20.3`。由於 npm registry 的 `xlsx` 版本停留在含已知高風險漏洞的 0.18.5，專案只從 SheetJS 官方 HTTPS 來源下載並 vendoring：

`https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`

tarball 位於 `vendor/xlsx-0.20.3.tgz`，本地 SHA-256 記錄於 `vendor/xlsx-0.20.3.sha256`。這是本專案下載後計算的完整性紀錄，不宣稱為官方公布值。

此版本高於 CVE-2023-30533／GHSA-4r6h-8v6p-xvw6 的修補門檻 `0.19.3`，也高於 CVE-2024-22363／GHSA-5pgg-2g8v-p4x9 的修補門檻 `0.20.2`。

## 集中限制

所有數值由 `src/manufacturing_ops/uploadLimits.ts` 集中定義：

| 項目 | 限制 |
|---|---:|
| 格式 | CSV、XLSX |
| 單一檔案 | 5 MiB |
| 資料列 | 5,000 筆，不含標題列 |
| 欄位 | 30 欄 |
| 工作表 | 1 張，隱藏工作表也計入 |
| 文字儲存格 | 500 字元 |
| 檔名 | 120 字元 |
| CSV 單列 | 10,000 字元 |

不支援 XLS、XLSM、XLSB、ODS、HTML、XML Spreadsheet、加密或密碼保護活頁簿。公式儲存格整份拒絕，不執行巨集。

## 處理順序

系統會在讀取檔案內容前檢查檔案物件、大小、檔名與副檔名。CSV 在交給 SheetJS 前檢查 BOM、NUL、引號結構、資料列、欄位與單列長度；XLSX 在解析前檢查 ZIP／OLE 簽章，以及可辨識的巨集、加密與外部連結 ZIP 項目。解析成功後再檢查工作表、資料列、欄位、儲存格長度與 SheetJS formula 欄位。

被拒絕的檔案不建立預覽、正式授權紀錄或分析結果；系統不保存 File 或 ArrayBuffer。檔案只在目前瀏覽器處理，不傳送到外部服務。

## SheetJS 解析設定

解析關閉 HTML、樣式、計算鏈、原始檔案保留及 VBA 保留，限制最多讀取標題列加 5,001 筆資料。為可靠檢查公式，解析期間保留 formula 欄位但不計算公式；發現任何 formula 欄位即拒絕整份檔案，且工作簿物件不會保存。

## 已知邊界

- ZIP 簽章只能證明容器形式；有效 XLSX 仍由 SheetJS 與工作簿檢查共同確認。
- 巨集、加密及外部連結的解析前檢查限於 ZIP 中可辨識的項目名稱；不得視為完整惡意檔案掃描。
- 瀏覽器端限制不能取代防毒、沙箱、內容拆解重建或組織端資安政策。
- 本工具不會執行公式或巨集，但正式生產環境仍應進行伺服器端掃描與隔離處理。

系統限制檔案格式、大小與資料量，拒絕公式及不支援格式，並使用 SheetJS CE 0.20.3。正式生產環境仍應搭配伺服器端掃描、隔離處理及組織資安政策。

## 驗證指令

```bash
shasum -a 256 -c vendor/xlsx-0.20.3.sha256
tar -xOf vendor/xlsx-0.20.3.tgz package/package.json | grep '"version"'
node -e "import('xlsx').then(m => console.log(m.version || m.default?.version))"
pnpm audit --prod
pnpm typecheck
pnpm test
pnpm build
pnpm verify
pnpm test:e2e
```

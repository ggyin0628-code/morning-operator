# CNC 早安廠長

「AI 生產異常與缺料追蹤助手」讓 CNC 加工廠、生管、物管與裝配主管匯入 CSV／XLSX，在瀏覽器本機產生每日生產異常摘要。

> 本專案是本機優先的公開範例工具。它不修改生產排程、不建立採購單、不連接 MES／SAP、不啟用金流、不寄送 Email／LINE，也不保證獲利、節省工時或改善交期。

## 線上範例

- GitHub Pages：[https://ggyin0628-code.github.io/morning-operator/](https://ggyin0628-code.github.io/morning-operator/)
- 原始碼：[https://github.com/ggyin0628-code/morning-operator](https://github.com/ggyin0628-code/morning-operator)

## 啟動

```bash
npx --yes pnpm@11.9.0 install
npx --yes pnpm@11.9.0 dev
```

需求為 Node.js 24 與 pnpm 11。開啟 `http://127.0.0.1:5173`。首頁可一鍵載入 24 筆繁體中文範例工單，也可下載範例 CSV 後再匯入測試。

第一次使用範例資料請依序：載入範例資料 → 執行分析 → 查看優先處理事項 → 下載每日報告。若改用自行上傳的 CSV／XLSX，執行分析前必須完成四項資料授權。詳見 [`docs/QUICK_START.zh-TW.md`](docs/QUICK_START.zh-TW.md)。

## 輸入格式

第一個工作表必須包含：工單號碼、品號、品名、訂單數量、已完成數量、預計開始日、預計完成日、目前製程、下一製程、缺料狀態、成套狀態、機台編號、庫存金額、客戶交期。

只支援 `.csv` 與 `.xlsx`。單檔上限 5 MiB，最多 5,000 筆資料、30 欄、1 張工作表，文字儲存格最多 500 字元；不支援 `.xls`、`.xlsm`、`.xlsb`，也不接受公式或巨集。資料只在目前瀏覽器工作階段的記憶體內解析，不會送往伺服器。

## 試算表上傳安全

專案使用從 SheetJS 官方 CDN vendoring 的 SheetJS Community Edition 0.20.3，tarball 來源與本地 SHA-256 記錄於 [`vendor/README.md`](vendor/README.md)。供應鏈與上傳限制驗證詳見 [`docs/SECURITY_UPLOAD_POLICY.zh-TW.md`](docs/SECURITY_UPLOAD_POLICY.zh-TW.md)。

系統限制檔案格式、大小與資料量，拒絕公式及不支援格式，並使用 SheetJS CE 0.20.3。正式生產環境仍應搭配伺服器端掃描、隔離處理及組織資安政策。

## 快速體驗流程

1. 點「載入範例資料開始體驗」，確認 24 筆範例工單已載入。
2. 直接執行分析，查看今日優先處理清單與異常工單。
3. 下載每日報告及異常 CSV，把核准狀態改成「已核准」，確認所有正式動作仍顯示「範例模式不執行」。
4. 查看開源授權、導入方案與效益試算；最後清除範例資料，確認報告重新鎖定。

完整 3～5 分鐘流程見 [`docs/DEMO_SCRIPT.zh-TW.md`](docs/DEMO_SCRIPT.zh-TW.md)。

## 商用交付功能

- Excel／CSV 範例範本、欄位規格、資料預覽與逐列錯誤報告。
- 自行上傳資料的主動授權確認、授權時間、本機 session ID、授權版本與狀態。
- 明確的草稿、待主管核准、已核准、已拒絕、範例模式不執行狀態。
- 每日報告、異常工單 CSV、列印與一鍵清除。
- 三種導入方案示意、本機導入需求評估與非保證性效益試算。
- 快速體驗入口與 3～5 分鐘操作腳本。

完整文件：

- [快速開始](docs/QUICK_START.zh-TW.md)
- [使用者指南](docs/USER_GUIDE.zh-TW.md)
- [驗收清單](docs/ACCEPTANCE_CHECKLIST.zh-TW.md)
- [資料授權](docs/DATA_AUTHORIZATION.zh-TW.md)
- [商業邊界](docs/COMMERCIAL_BOUNDARIES.zh-TW.md)
- [快速體驗操作腳本](docs/DEMO_SCRIPT.zh-TW.md)

## 驗證

```bash
npx --yes pnpm@11.9.0 typecheck
npx --yes pnpm@11.9.0 test
npx --yes pnpm@11.9.0 build
npx --yes pnpm@11.9.0 verify
npx --yes pnpm@11.9.0 exec playwright install chromium
npx --yes pnpm@11.9.0 test:e2e
```

Playwright 的 Chromium 只用於本機端對端驗收；不需要 `sudo` 或 macOS 額外系統權限。

## 範例模式安全邊界

- 不自動修改生產排程
- 不自動建立採購單
- 不寫入 MES 或 SAP
- 不對客戶承諾交期
- 所有對外通知都需要人工核准
- 不串接金流、Email 或 LINE

## 來源、授權與修改聲明

本專案衍生自 [Morning Operator / 早安店長](https://github.com/mars-tw/morning-operator)，原始專案採用 **Apache License 2.0**。

- 本專案保留上游完整 [`LICENSE`](LICENSE)，並新增 [`NOTICE`](NOTICE) 與 [`ATTRIBUTION.md`](ATTRIBUTION.md)。
- 上游在 2026-07-20、commit `a6bd0f69406c3835dad0fad17494e85aa99580c7` 的查核結果沒有 NOTICE；本專案新增的 NOTICE 是衍生作品歸屬說明，不取代或修改授權條款。
- CNC 早安廠長新增 `manufacturing_ops`、CNC 規則、繁中儀表板、資料授權、核准護欄、交付匯出、導入方案、效益試算、文件與測試。
- 本專案不是原作者官方產品，原作者沒有為 CNC 早安廠長背書、認證或提供成效保證。
- 上游原始貢獻與 CNC 衍生修改的詳細責任界線請見 [`ATTRIBUTION.md`](ATTRIBUTION.md)。

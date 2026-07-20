# CNC 早安廠長

「AI 生產異常與缺料追蹤助手」Demo，讓 CNC 加工廠、生管、物管與裝配主管匯入 Excel / CSV，在瀏覽器本機產生每日生產異常摘要。

> 本專案是本機優先的商用交付 Demo。它不修改生產排程、不建立採購單、不連接 MES／SAP、不啟用金流、不寄送 Email／LINE，也不保證獲利、節省工時或改善交期。

## 線上 Demo

- 上一版 Demo（本輪未部署）：[https://ggyin0628-code.github.io/morning-operator/](https://ggyin0628-code.github.io/morning-operator/)
- 原始碼：[https://github.com/ggyin0628-code/morning-operator](https://github.com/ggyin0628-code/morning-operator)

![CNC 早安廠長儀表板](docs/assets/dashboard-demo.png)

![異常工單追蹤與機台負荷](docs/assets/anomaly-demo.png)

| 資料授權閘門 | 商業方案與效益試算 |
|---|---|
| ![四項資料授權與老師驗收入口](docs/assets/authorization-demo.png) | ![三種導入方案與本機效益試算](docs/assets/commercial-plan-demo.png) |

## 啟動

```bash
npx --yes pnpm@11.5.2 install
npx --yes pnpm@11.5.2 dev
```

需求為 Node.js 24 與 pnpm 11。開啟 `http://127.0.0.1:5173`。首頁預載 24 筆繁體中文製造工單，也可下載範例 CSV 後再匯入測試。

第一次使用請依序：載入 Demo → 完成四項資料授權 → 執行分析 → 下載每日報告。詳見 [`docs/QUICK_START.zh-TW.md`](docs/QUICK_START.zh-TW.md)。

## 輸入格式

第一個工作表必須包含：工單號碼、品號、品名、訂單數量、已完成數量、預計開始日、預計完成日、目前製程、下一製程、缺料狀態、成套狀態、機台編號、庫存金額、客戶交期。

支援 `.csv`、`.xlsx` 與 `.xls`。資料只在目前瀏覽器工作階段的記憶體內解析，不會送往伺服器。

## 老師三分鐘驗收

1. 點「開始老師驗收並載入 24 筆 Demo」，未授權直接分析應被阻擋。
2. 勾選四項資料授權後執行分析，查看今日優先清單與異常工單。
3. 下載每日報告及異常 CSV，把核准狀態改成「已核准」，確認所有正式動作仍顯示「Demo 不執行」。
4. 查看開源授權、導入方案與效益試算；最後清除 Demo，確認報告重新鎖定。

完整 3～5 分鐘流程見 [`docs/DEMO_SCRIPT.zh-TW.md`](docs/DEMO_SCRIPT.zh-TW.md)。

## 商用交付功能

- Excel／CSV Demo 範本、欄位規格、資料預覽與逐列錯誤報告。
- 主動資料授權確認、授權時間、Demo session ID、授權版本與狀態。
- 明確的草稿、待主管核准、已核准、已拒絕、Demo 不執行狀態。
- 每日報告、異常工單 CSV、列印與一鍵清除。
- 三種導入方案示意、本機 Demo 評估表單與非保證性效益試算。
- 老師驗收入口與 3～5 分鐘操作腳本。

完整文件：

- [快速開始](docs/QUICK_START.zh-TW.md)
- [使用者指南](docs/USER_GUIDE.zh-TW.md)
- [驗收清單](docs/ACCEPTANCE_CHECKLIST.zh-TW.md)
- [資料授權](docs/DATA_AUTHORIZATION.zh-TW.md)
- [商業邊界](docs/COMMERCIAL_BOUNDARIES.zh-TW.md)
- [Demo 操作腳本](docs/DEMO_SCRIPT.zh-TW.md)

## 驗證

```bash
npx --yes pnpm@11.5.2 typecheck
npx --yes pnpm@11.5.2 test
npx --yes pnpm@11.5.2 build
npx --yes pnpm@11.5.2 verify
npx --yes pnpm@11.5.2 exec playwright install chromium
npx --yes pnpm@11.5.2 test:e2e
```

Playwright 的 Chromium 只用於本機端對端驗收；不需要 `sudo` 或 macOS 額外系統權限。

## Demo 安全邊界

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

第二輪修正依作業限制只保留在本機工作樹，未 commit、未 push、未部署；README 上方公開連結在正式核准發布前仍是前一版 Demo。

# CNC 早安廠長

「AI 生產異常與缺料追蹤助手」Demo，讓 CNC 加工廠、生管、物管與裝配主管匯入 Excel / CSV，在瀏覽器本機產生每日生產異常摘要。

## 線上 Demo

- Demo：[https://ggyin0628-code.github.io/morning-operator/](https://ggyin0628-code.github.io/morning-operator/)
- 原始碼：[https://github.com/ggyin0628-code/morning-operator](https://github.com/ggyin0628-code/morning-operator)

![CNC 早安廠長儀表板](output/playwright/cnc-morning-operator-dashboard.png)

## 啟動

```bash
pnpm install
pnpm dev
```

開啟 `http://127.0.0.1:5173`。首頁預載 24 筆繁體中文製造工單，也可下載範例 CSV 後再匯入測試。

## 輸入格式

第一個工作表必須包含：工單號碼、品號、品名、訂單數量、已完成數量、預計開始日、預計完成日、目前製程、下一製程、缺料狀態、成套狀態、機台編號、庫存金額、客戶交期。

支援 `.csv`、`.xlsx` 與 `.xls`。資料只在目前瀏覽器工作階段的記憶體內解析，不會送往伺服器。

## 驗證

```bash
pnpm typecheck
pnpm test
pnpm build
pnpm verify
```

## Demo 安全邊界

- 不自動修改生產排程
- 不自動建立採購單
- 不寫入 MES 或 SAP
- 不對客戶承諾交期
- 所有對外通知都需要人工核准
- 不串接金流、Email 或 LINE

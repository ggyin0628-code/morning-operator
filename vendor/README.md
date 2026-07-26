# SheetJS Community Edition 0.20.3

- 套件名稱：`xlsx`（SheetJS Community Edition）
- 版本：`0.20.3`
- 官方下載來源：<https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz>
- 下載日期：2026-07-26
- 本地 SHA-256：`8dc73fc3b00203e72d176e85b50938627c7b086e607c682e8d3c22c02bb99fe8`
- 使用原因：npm registry 的 `xlsx` 停留在含已知高風險漏洞的 0.18.5，因此依 SheetJS 官方 Community Edition 發布來源 vendoring 0.20.3。
- 對應風險：CVE-2023-30533／GHSA-4r6h-8v6p-xvw6（Prototype Pollution，影響 `<0.19.3`）；CVE-2024-22363／GHSA-5pgg-2g8v-p4x9（ReDoS，影響 `<0.20.2`）。

上述 SHA-256 是本專案下載後計算的本地完整性紀錄，不宣稱為 SheetJS 官方公布的 checksum。

驗證方式：

```bash
shasum -a 256 -c vendor/xlsx-0.20.3.sha256
tar -xOf vendor/xlsx-0.20.3.tgz package/package.json | grep '"version"'
```

# 安全性政策

## 支援版本

目前只有預覽版（`0.x` preview）。只有最新的預覽標籤會接受安全性修正。

## 回報安全性問題

**請不要以公開 issue、PR 或討論區回報安全性問題。**

請使用本 repository 的 **Security → Report a vulnerability**（GitHub 私密安全公告／private vulnerability reporting）。維護者會在 GitHub 私密公告中與你溝通。

> 維護者注意：此功能必須先在 repository 的 Settings → Security 中手動啟用；未啟用前，上述入口不存在，發佈前需確認。

回報內容建議包含：

- 受影響的版本或 commit；
- 重現步驟與預期結果；
- 影響範圍（例如資料外洩、錯誤寫入鬧鐘、繞過 ownership 檢查）；
- 你是否已公開相關內容。

## 絕對不要張貼的內容

無論在哪個管道，請勿張貼以下內容，即使是為了重現問題：

- API token、GitHub token、雲端憑證、私密金鑰或密碼；
- Shortcuts 分享連結、簽名網址（含 `sig=`、`X-Amz-Signature` 等簽名參數）或任何可被重放的 URL；
- 個人鬧鐘資料、家庭或工作的鬧鐘標籤、裝置識別資訊；
- 內網 IP、私人網域、隧道或主機的內部識別碼。

若已不慎張貼，請立即私下通知維護者，並撤銷或輪替該密鑰或網址。

## 本專案的安全邊界

- 鬧鐘響鈴只由 iOS 原生 Clock 負責；PWA 不模擬響鈴。
- 預覽版不提供鬧鐘建立、修改或刪除。
- Shortcuts 橋接在 M0 實測前為草案，所有能力標為 UNKNOWN 或 NOT_TESTED。
- 寫入必須有 ownership 驗證與冪等保護；任何無法確認所有權的操作都必須拒絕。
- 目前沒有伺服器端服務，也沒有使用者帳號。
- 已知依賴風險：`npm audit` 曾回報既有依賴的漏洞，追蹤與修正見 [`docs/TESTING.md`](docs/TESTING.md) 與 M6 規劃。

## 超出範圍

- iOS、iPadOS 或 Shortcuts 本身的漏洞請直接向 Apple 回報。
- 第三方 App 的私有 URL scheme 或資料庫存取，不屬於本專案的支援範圍，也不得作為測試手段。

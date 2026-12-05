# 貢獻指南

感謝你關心 StrawAlarm。本專案目前是預覽階段，且鬧鐘功能尚未通過 iPhone 實機 Gate，所以貢獻前請先閱讀下列規則。

## 1. 不得提交秘密

- 禁止提交 token、密碼、私密金鑰、`.env` 檔案、簽名網址或 Shortcuts 分享連結。
- 禁止提交個人鬧鐘資料、裝置識別資訊或私人路徑（例如本機絕對路徑、內網位址）。
- 提交前執行：

  ```sh
  bash scripts/secret-scan.sh
  bash scripts/tests/secret-scan-selftest.sh
  ```

- CI 的 `secret-scan` 會掃描工作樹與所有歷史 commit；命中即失敗。若誤提交秘密，請依 [`SECURITY.md`](SECURITY.md) 處理，**不要**只靠再次提交刪除。

## 2. 測試是必要條件

- 任何改動都必須執行並通過與其相關的檢查，至少包含：
  - `npm run typecheck`
  - `npm run build`
  - `bash scripts/secret-scan.sh` 與 `bash scripts/tests/secret-scan-selftest.sh`
- 改動 UI 時，需提供 Playwright 或可重現的瀏覽器驗證，並描述結果。
- PR 中必須寫明實際執行的指令與結果；不得只寫「應該可以」。
- 無法執行的測試必須明確列為未測項目與原因，不得視為通過。

## 3. Gate 規則

- 本專案以 [`docs/MILESTONES.md`](docs/MILESTONES.md) 定義的 Gate 管理進度。
- **測試通過不等於 Gate PASS。** Gate 需要獨立唯讀審計與可追溯的真機證據。
- 不得修改 Gate 狀態、把 `NOT_TESTED` 或 `BLOCKED` 改寫為 PASS，或在文件中宣稱 iPhone 已驗證。
- 任何會影響鬧鐘行為的 PR，必須在描述中寫明 **Gate 影響**：不影響、影響哪一個 Gate，以及對應的證據。
- 在 M0 Gate 通過前，不得開放鬧鐘建立、修改或刪除功能。

## 4. 產品原則（不得違反）

- 真正響鈴只由 iOS 原生 Clock 負責。
- PWA 不得以 Web Push、`setTimeout`、Service Worker 或其他計時器模擬響鈴。
- 不得操作非 StrawAlarm 擁有的鬧鐘；寫入前必須確認所有權。
- 不得以任何方式要求使用者修改裝置時間或時區。

## 5. 提交與 PR

- 不要提交 `node_modules/`、`.nuxt/`、`.output/` 或 `.worktrees/`。
- 不要提交空的 commit。
- Commit 訊息使用清楚的祈使句（建議 Conventional Commits 格式，例如 `docs: clarify shortcuts gate`）。
- 更新行為時，請同步更新 [`CHANGELOG.md`](CHANGELOG.md) 的 `Unreleased` 區段。
- 使用 `.github/pull_request_template.md` 完成檢查清單。

## 6. 文件

- 文件使用繁體中文，術語與 `MILESTONES.md`、`ARCHITECTURE.md` 保持一致。
- 不得在文件中留下本機絕對路徑、私人網域、內網位址或任何簽名參數。
- 文件連結須指向 repository 內實際存在的檔案。

## 7. 授權

提交貢獻即表示你同意依 [MIT License](LICENSE) 授權你的貢獻。

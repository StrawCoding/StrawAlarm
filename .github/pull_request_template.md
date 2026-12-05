## 變更摘要

<!-- 說明改了什麼、為什麼改。 -->

## 相關議題

<!-- 例如 Closes #123；若無請留空。 -->

## Gate 影響（必填）

- [ ] 不影響任何里程碑 Gate
- [ ] 影響以下 Gate（請列出編號並附證據）：

> 測試通過不等於 Gate PASS。請勿在此 PR 中把 `NOT_TESTED`、`UNKNOWN` 或 `BLOCKED` 改寫為 PASS。

## 檢查清單

- [ ] 已執行 `npm run typecheck`，結果：
- [ ] 已執行 `npm run build`，結果：
- [ ] 已執行 `bash scripts/secret-scan.sh`，結果：
- [ ] 已執行 `bash scripts/tests/secret-scan-selftest.sh`，結果：
- [ ] 若涉及 UI，已提供 Playwright 或瀏覽器驗證結果（或說明未測原因）
- [ ] 沒有提交任何秘密（token、密碼、`.env`、簽名網址、Shortcuts 分享連結）
- [ ] 沒有提交 `node_modules/`、`.nuxt/`、`.output/`、`.worktrees/` 或本機絕對路徑
- [ ] 沒有引入新的依賴；若有，已說明理由與授權
- [ ] 沒有使用 Web Push、`setTimeout`、Service Worker 或其他計時器模擬鬧鐘響鈴
- [ ] 若影響使用者可見行為，已更新 `CHANGELOG.md` 的 `Unreleased` 區段
- [ ] 若影響文件，已確認文件連結指向 repository 內實際存在的檔案

## 測試證據

<!-- 貼上指令與結果摘要（不要貼秘密或個人資料）。未測項目請註明原因與風險。 -->

## 未驗證事項

<!-- 誠實列出本 PR 未能驗證的部分。 -->

# 發佈與版本政策

## 1. 版本號（SemVer）

採用 [Semantic Versioning 2.0.0](https://semver.org/)：`MAJOR.MINOR.PATCH`，並以預發佈標籤表示未正式完成的版本。

- 預覽版標籤格式：`vX.Y.Z-preview.N`，例如 `v0.1.0-preview.1`。
- 正式版標籤格式：`vX.Y.Z`，例如 `v1.0.0`。
- `package.json` 的 `version` 欄位為單一版本來源，**不含 `v` 前綴**，例如 `"version": "0.1.0-preview.1"`。
- 發佈標籤必須與 `package.json` 的 `version` 完全對應（`vX.Y.Z-preview.N` ↔ `X.Y.Z-preview.N`）。`release.yml` 會驗證此對應，不一致即失敗。

在 `0.x` 階段，任何里程碑 Gate 的變化都可能伴隨不相容的行為調整，因此仍以預覽標籤發佈。

## 2. 何時使用預覽與正式版本

| 條件 | 允許的標籤 | GitHub Release 標記 |
|---|---|---|
| 尚未有任何 iPhone Gate 被獨立審計 PASS（目前狀態） | `vX.Y.Z-preview.N` | **Pre-release** |
| 特定 Gate 經獨立審計 PASS，且維護者在 repository variable 設定 `PRODUCTION_GATE_ACCEPTED=true` | `vX.Y.Z` | 正式版 |

重點規則：

- **沒有 Gate 通過前，不得建立不含 `-preview` 的標籤。** `release.yml` 會擋下沒有 `-preview` 的標籤，除非 `PRODUCTION_GATE_ACCEPTED` 為 `true`。
- `PRODUCTION_GATE_ACCEPTED` 只是防誤觸開關，**不是** Gate 證據。Gate PASS 的證據是 `MILESTONES.md` 中的獨立審計紀錄；維護者還應在 environment `production` 設定 required reviewers，由審核者確認證據後才放行正式發佈。
- 正式標籤只能在 Gate PASS 並記錄於 [`MILESTONES.md`](MILESTONES.md) 之後建立。
- 預覽版不得宣稱提供鬧鐘功能、不得宣稱 iPhone 已驗證，也不得宣稱為正式網址。

## 3. CHANGELOG 規則

[`CHANGELOG.md`](../CHANGELOG.md) 依 [Keep a Changelog](https://keepachangelog.com/zh-TW/1.1.0/) 格式撰寫。

- 每個版本一個標題：`## [X.Y.Z-preview.N] - YYYY-MM-DD`。`release.yml` 以此標題擷取發佈說明。
- 可在版本區段內另加 `### Notes`，用來列出發佈限制（例如「本版本沒有可運作的鬧鐘功能」）。
- 未發佈的變更放在 `## [Unreleased]`，發佈時改為版本標題。
- 分類使用：`Added`、`Changed`、`Deprecated`、`Removed`、`Fixed`、`Security`。
- 只記錄**實際存在於該標籤樹中**的內容。尚未合併或未通過驗證的功能不得寫成已完成。
- 若某功能狀態是「未實作」或「未驗證」，必須在條目中明確寫出，不得以措辭模糊掩蓋。
- 安全性修正另列於 `Security`，但不得在公開條目中揭露可被利用的細節，直到修正發佈。

## 4. 發佈流程

1. 確認 `main` 上的 CI 全數通過（typecheck、build、secret-scan）。
2. 更新 `package.json` 的 `version`，並在 `CHANGELOG.md` 建立對應版本標題。
3. 在本機執行：`npm ci`、`npm run typecheck`、`npm run build`、`bash scripts/secret-scan.sh`、`bash scripts/tests/secret-scan-selftest.sh`。
4. 建立註解標籤並推送（標籤名稱必須符合 `vX.Y.Z-preview.N` 或 `vX.Y.Z`）：

   ```sh
   git tag -a v0.1.0-preview.1 -m "StrawAlarm v0.1.0-preview.1"
   git push origin v0.1.0-preview.1
   ```

5. `release.yml` 自動執行兩個 job：
   - `build`（只有 `contents: read`）：驗證標籤格式與 `package.json` 版本一致；正式標籤只在 `PRODUCTION_GATE_ACCEPTED=true` 時放行；執行秘密掃描與其自我測試；`npm ci`、`npm run typecheck`、`npm run build`；將 `.output/public` 打包為 `strawalarm-<version>-static.tar.gz` 並產生 SHA-256；從 CHANGELOG 擷取對應章節。
   - `publish`（只有此 job 具 `contents: write`，且只在 `build` 成功後執行）：建立 GitHub Release；預覽標籤標記為 Pre-release。預覽標籤使用 environment `preview`，正式標籤使用 environment `production`。
6. 檢查 Release 頁面：標記是否正確、說明是否與 CHANGELOG 一致、附件是否可下載。

## 5. 預覽部署

`deploy-preview.yml` 只在手動觸發（`workflow_dispatch`）時執行，且需同時符合：

- 使用 GitHub environment `preview`（可在 repository 設定保護規則與審核者）；
- repository variable `DEPLOY_PREVIEW_ENABLED` 為 `true`。

該工作流程會建置並上傳產物 `strawalarm-preview-<run_id>`，然後**只輸出手動部署步驟**。工作流程本身不含任何密鑰；若未來需要自動部署，必須在 environment secret 中設定，且不得寫入 repository 檔案。

## 6. 正式部署

本 repository 目前**沒有**正式部署工作流程，且不應建立，直到 M7 的實機驗收、文件與獨立審計全部 PASS。正式部署的設計必須另行建立任務與審查。

## 7. 撤回與修正

- 錯誤的預覽發佈：將 Release 標記為 Draft 或刪除，並在 CHANGELOG 註明；不得以覆寫既有標籤的方式修正。
- 錯誤的標籤：未公開前可以在本機刪除後重建；已公開的標籤**禁止改寫**，應發佈新的 `preview.N+1`。
- 以上操作都需要維護者核准。

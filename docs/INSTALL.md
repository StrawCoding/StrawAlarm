# 安裝指南

本文件說明開發安裝與預覽安裝。目前沒有正式發佈版本；預覽版不提供鬧鐘建立、修改或刪除功能（見 [README](../README.md)）。

## 1. 系統需求

| 項目 | 需求 |
|---|---|
| Node.js | 版本以 [`.nvmrc`](../.nvmrc) 為準（目前 `26.12.1`）。 |
| npm | 隨 Node.js 安裝；使用 repository 的 `package-lock.json`。 |
| Git | 取得原始碼與開發分支。 |

以 nvm 切換到專案指定版本：

```sh
nvm install      # 讀取 .nvmrc 並安裝
nvm use          # 切換到 .nvmrc 指定版本
node -v          # 應輸出 v26.12.1（或 .nvmrc 內容所指定版本）
```

## 2. 開發安裝

```sh
git clone <repository-url> StrawAlarm
cd StrawAlarm
nvm use
npm ci
```

- 使用 `npm ci`，不使用 `npm install` 更新 lockfile。`npm ci` 會依 `package-lock.json` 精確安裝依賴。
- `postinstall` 會執行 `nuxt prepare`，產生 `.nuxt/` 型別資料。
- 安裝期間 npm 可能顯示類似 `install-scripts blocked` 的警告（例如 `esbuild` 的安裝腳本）。這是 npm 的預設腳本政策；**本專案未設定 `allowScripts`、未設定 `ignore-scripts`，也不得為了消除警告而新增 allowlist 或停用腳本**。若需要調整 npm 政策，須另行提出並獲得核准。

常用指令：

```sh
npm run dev         # 開發伺服器（預設 http://localhost:3000）
npm run build       # 靜態輸出 .output/public（同 nuxt generate）
npm run typecheck   # nuxt typecheck
```

## 3. 預覽安裝（靜態）

預覽版是純靜態 PWA，沒有後端伺服器，也沒有資料庫。

```sh
npm ci
npm run build
```

建置成果位於 `.output/public/`。可用任何靜態檔案伺服器提供，例如本機：

```sh
python3 -m http.server 4173 --directory .output/public
# 開啟 http://localhost:4173/
```

注意事項：

- iOS Safari 的「加入主畫面」與 Service Worker 需要 HTTPS 網域；`localhost` 僅供開發者在本機驗證。
- 本 repository 尚未指定正式的預覽主機。`deploy-preview.yml` 只會上傳建置成果並輸出手動部署步驟，不會把檔案送到任何主機（見 [`docs/RELEASE.md`](RELEASE.md)）。
- 預覽版**不是**正式服務，不得宣稱為正式網址。
- 預覽版不提供鬧鐘建立、修改或刪除；iPhone 上的 Shortcuts 實測流程請見 [`SHORTCUTS-SETUP.md`](SHORTCUTS-SETUP.md)，且目前全部為 NOT_TESTED。

## 4. 驗證安裝

```sh
npm run typecheck   # 預期 exit 0
npm run build       # 預期 exit 0，並產生 .output/public/index.html
bash scripts/secret-scan.sh
bash scripts/tests/secret-scan-selftest.sh
```

## 5. 已知限制

- `npm audit` 在既有依賴上回報漏洞（見 [`docs/TESTING.md`](TESTING.md) 的 2026-12-04 紀錄）。本安裝指南不宣稱依賴已清零；升級需依 M6 規劃做相容性驗證，不得以盲目 major 降版或 override 處理。
- 尚未有 `npm test` 腳本，也沒有 `tests/` 目錄；CI 的 `pwa-smoke` 會以明確訊息略過，直到測試加入。

## 6. 不要在此安裝的內容

- 不要在 repository 中放置 `.env` 或任何密鑰；`.env*` 已列於 `.gitignore`（`.env.example` 除外）。
- 不要把 `node_modules/`、`.nuxt/`、`.output/` 或 `.worktrees/` 加入 commit。

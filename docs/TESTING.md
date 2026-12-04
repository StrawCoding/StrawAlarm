# StrawAlarm 測試／驗收紀錄（啟動階段）

日期：2026-12-04（本機建置）

## M1 離線 payload 修復回歸（2026-12-05）

### 可重現命令

在此 repo worktree 根目錄執行（以下命令適用於此 Kanban worktree 共用主 checkout 的既有 `node_modules`；不安裝或變更依賴）：

```sh
npm run typecheck
npm run build
npm run test:offline
```

`npm run build` 產生 `.output/public` 靜態站及 Workbox `generateSW` worker；`npm run test:offline` 使用專案既有 `@playwright/test`／Chromium，啟動本機靜態檔案伺服器並以 390×844 viewport 驗證。測試首次載入後明確註冊產生的 `/sw.js`、等待 worker active、重新載入以確認 controller，接著透過 CDP 清除 browser HTTP cache、切換 offline 並 reload。回歸只記錄並斷言該次 offline reload 期間收到的 payload response；之前載入階段的 payload 不會被當作證據。

### 驗證結果

- `npm run typecheck` — PASS（exit 0）。
- `npm run build` — PASS（exit 0）；Nuxt 4.7.1、Vite 8.4.1、Chromium 回歸測試 159.0.8154.6；Workbox `generateSW` precache 14 entries，包含 `_payload.json`。
- 冷 HTTP cache 且 offline reload — PASS：文件中的 `/_payload.json?_b=<build-id>` 回應 200，Playwright `response.fromServiceWorker()` 為 true；因此驗證到的是 Workbox precache，而非 browser HTTP cache 或網路回應。
- 頁面標題、`main`、主標題、安全提示及 disabled「尚未啟用」按鈕均通過；console、pageerror、requestfailed、CDP ServiceWorker workerErrorReported 均為 0。
- Worker 使用 `ignoreURLParametersMatching: [/^_b$/]`；測試亦檢查生成的 `sw.js` payload precache entry 與精確 `_b` matcher，沒有忽略其他 query 參數。
- 測試 harness 明確註冊 `sw.js` 以使 SW/controller 狀態可重複；此項不是對應用程式自動註冊 UX 的獨立驗證。

### Clean archive／共享依賴驗證與限制

本次從精確基線 `82c619e6ae9952f02cff273f624a7b44b9fcc763` 建立乾淨 git archive，再將其 `node_modules` symlink 指向 repo 共用依賴目錄，執行 `npm run build`：PASS（exit 0，Nuxt 4.7.1，Workbox 14 entries）。因此本次無法重現審計所報 `#internal/nuxt/paths` 由 `node_modules/.cache/nuxt/.nuxt/dist/server/server.mjs` 解析失敗；此結果不支持修改產品設定或放寬 build 錯誤。該測試不是隔離依賴的 clean install：受「不安裝依賴／不改 lockfile」限制，沒有在獨立 node_modules 中執行安裝與建置。故原先錯誤的確切觸發狀態尚未確認；共享的 `node_modules/.cache/nuxt` 可能受既有生成快取狀態影響，但目前沒有證據可將其定為確切根因。

重跑共享依賴 archive 檢查可用：

```sh
REPO_ROOT="$(git rev-parse --show-toplevel)"
SHARED_NODE_MODULES="$(cd "$REPO_ROOT/../../node_modules" && pwd -P)"
BASE=82c619e6ae9952f02cff273f624a7b44b9fcc763
CLEAN="$(mktemp -d "${TMPDIR:-/tmp}/strawalarm-clean-build.XXXXXX")"
git -C "$REPO_ROOT" archive "$BASE" | tar -x -C "$CLEAN"
ln -s "$SHARED_NODE_MODULES" "$CLEAN/node_modules"
(cd "$CLEAN" && npm run build)
```

## M1 初始 PWA shell 驗證

- `npm run typecheck` — PASS（exit 0）。
- `npm run build`（Nuxt static generate）— PASS（exit 0）；Nuxt 4.7.1、Vite 8.4.1；Workbox generateSW 預快取 14 entries，輸出 `.output/public/sw.js`。
- Production static output 以本機 HTTP static server 提供；Playwright HeadlessChrome 144、viewport 390×844：
  - 頁面標題 `StrawAlarm`、manifest `/manifest.webmanifest` — PASS。
  - M0 未過前，防護文案可見、鬧鐘操作按鈕 disabled — PASS。
  - Service Worker 註冊並 active — PASS；重新載入後頁面受 SW controller 控制 — PASS。
  - 模擬瀏覽器斷網後重新載入 `/`，標題、主標題及安全提示仍顯示 — PASS。
  - Playwright `pageerror`、console error 與 ServiceWorker error — 0。
- 非產品測試用 Chrome browser harness 曾顯示 `navigator.serviceWorker` 未提供；以專案 Playwright browser context（serviceWorkers=allow）重測成功，故產品驗證依後者為準。
- 起初 Workbox precache 將 Nuxt `200.html`/`404.html` clean URL 加入 manifest，導致 SW install 回報 `bad-precaching-response`；用實際 CDP `ServiceWorker.workerErrorReported` 確認後，設定只預快取 `index.html`、排除 200/404 error pages，再跑完整 static/offline 驗證通過。

## 已知未完成／風險

- M0 Shortcut/Clock 能力、CRUD 與真機鎖屏流程仍在驗證；此文件不證明 iPhone 實機行為。
- Dexie data persistence、排程引擎與同步功能屬 M2 之後，尚未實作。
- M1 尚待 Kanban 配對的獨立唯讀審計；因此 M1 不可標記完成。
- `npm audit --omit=dev` 於 2026-12-04 回報 10 項：9 moderate、1 high；涉及 Nuxt/Nitro、archiver/readdir-glob/minimatch 與 transitive tar。此初始依賴風險須在 M6 追查根因、升級/兼容驗證並清零或提供核准的精確風險處置；目前不得部署為正式服務。`npm audit fix --dry-run` 沒提供安全相容的自動修復方案，故未盲目套用 major downgrade/override。
- iPhone、iOS Shortcuts/Clock 與鎖屏/鬧鐘響鈴沒有在本機環境實測，全部待人工驗證。

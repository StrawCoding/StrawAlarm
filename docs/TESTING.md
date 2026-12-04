# StrawAlarm 測試／驗收紀錄（啟動階段）

日期：2026-12-04（本機建置）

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

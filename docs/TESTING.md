# StrawAlarm 測試／驗收紀錄（啟動階段）

日期：2026-12-04（本機建置）

## M1 R2：無障礙、主題與 PWA 殼層（0.1.0-preview.2）

本節是 R2 的可重現命令與預期輸出摘要。執行結果、原始 stdout/stderr 尾段及 NOT_TESTED 清單記錄在獨立 HTML 驗收報告中（不進入 repo）。

### 命令

```sh
npm ci                      # esbuild postinstall 仍被 npm allowScripts 阻擋，屬預期，不需要
npm run typecheck           # nuxt typecheck
npm run build               # nuxt generate + Workbox generateSW
npm run test:offline        # M1 離線 payload 回歸（斷言未放寬）
# 全新 build-B 變體：目的地必須是 $TMPDIR 下尚不存在的 strawalarm-variant-<label>
VARIANT_DIR="$(node -p 'require("node:os").tmpdir() + "/strawalarm-variant-build-b-" + require("node:crypto").randomUUID().replaceAll("-", "")')"
node tests/build-config-variant.mjs build-b "$VARIANT_DIR"   # 輸出 JSON 含 publicOutput
PWA_BUILD_B="$VARIANT_DIR/.output/public" npm run test:offline:lifecycle
npm run test:a11y           # tests/a11y.mjs + tests/pwa-shell.mjs（需先 npm run build）
```

`npm run test:a11y` 會讀取 `.output/public`，並把證據寫到 `.output/test-evidence/`（已被 `.gitignore` 的 `.output` 涵蓋，不提交）。

### 預期輸出摘要（exit 0）

- `typecheck`：exit 0，無 TypeScript 錯誤。
- `build`：exit 0；Vite PWA 報告 `precache 19 entries`，且不得出現 `Duplicate precache manifest entries` 警告。
- `test:offline`：JSON `"result": "PASS"`，`viewport: "390x844"`，`payloadFromServiceWorker: true`，四類 error 陣列皆為空。
- `test:offline:lifecycle`（PWA_BUILD_B 指向新 build-B）：JSON `"result": "PASS"`，`updateObservation.visiblePrompt: false`，`servedBuildBThemeColor: "#172019"`，四類 error 陣列皆為空。
- `test:a11y`：`tests/a11y.mjs` 依序輸出 14 行 `PASS`（A：axe 6 組 light/dark × 320/390/1280、對比、landmarks／accessibility tree、鍵盤焦點；B：主題 ×2；C：reduced motion；D：RWD；E：safe area），並以 `"result": "PASS"` 結束；接著 `tests/pwa-shell.mjs` 輸出 10 行 `PASS`（G manifest、F icons／head／maskable、H1 manifest、H2 SW、H4 install 觀察、H3 離線冷啟動、Pixel 7 模擬），以 `"result": "PASS"` 結束。兩者 exit 皆為 0。
- 任一 axe critical／serious、水平溢位、目標小於 44×44、焦點環缺失、console／page／request／Service Worker 錯誤皆會 `FAIL` 並 exit 1。

### 邊界

- `a11y` 的 axe 以 `wcag2a/wcag2aa/wcag21a/wcag21aa/wcag22aa/best-practice` 執行；僅 critical／serious 為阻擋門檻，其餘分級列入證據 JSON。
- 主題僅為 UI 偏好（`localStorage` key `strawalarm.theme`），不含鬧鐘資料。
- Pixel 7 為 Playwright 裝置模擬，不等同 Android Chrome 實機安裝。
- iPhone 安全區、iOS 加入主畫面、iOS 返回手勢、Android Chrome 安裝提示、Windows／macOS／Linux 安裝仍為 NOT_TESTED（人工項目）。

## M1 離線 payload 修復回歸（2026-12-05）

### Track A toolchain 與可重現命令

本次驗證使用 Node `v26.12.1`、npm `12.2.2`（`.nvmrc`、`packageManager` 與 exact `engines` 已釘選）；lockfile 中 Nuxt 為 `4.7.1`，其 Node engine 為 `^22.22.3 || ^24.15.0 || >=26.0.0`。本 worktree 執行 `npm ci` exit 0，`node_modules` 為非 symlink；npm 明確警告 `esbuild@0.28.2` install script 未列入 `allowScripts` 而被阻擋，本次未批准／放寬該政策。npm ci 未改寫 `package-lock.json`。

```sh
set -euo pipefail
# 可攜預設使用 OS temp；此 Hermes 執行環境可明確覆寫至自己的 scratch。
export TMPDIR="${TMPDIR:-$(node -p 'require("node:os").tmpdir()')}"
# Hermes 驗證環境可用此安全覆寫；不要將此主機路徑寫入 app/runtime 設定。
# export TMPDIR="$HOME/.hermes/cache/scratch"
npm ci
npm run typecheck
npm run build
npm run test:offline

# Builder 以 mkdir(recursive:false) 原子建立全新目錄；重跑必須產生新名稱，禁止重用/清除既有目錄。
VARIANT_DIR="$(node -p 'require("node:os").tmpdir() + "/strawalarm-variant-build-b-" + require("node:crypto").randomUUID().replaceAll("-", "")')"
VARIANT_LOG="$(mktemp "${TMPDIR%/}/strawalarm-variant-log.XXXXXX")"
node tests/build-config-variant.mjs build-b "$VARIANT_DIR" 2>&1 | tee "$VARIANT_LOG"
BUILD_B_PUBLIC="$(node -e 'const fs=require("node:fs"); const s=fs.readFileSync(process.argv[1],"utf8"); const m=s.match(/"publicOutput": "([^"]+)"/); if(!m) process.exit(1); process.stdout.write(m[1])' "$VARIANT_LOG")"
PWA_BUILD_B="$BUILD_B_PUBLIC" npm run test:offline:lifecycle
```

`npm run build` 產生 `.output/public` 靜態站及 Workbox `generateSW` worker。Playwright acceptance 依賴產品注入的自動 SW 註冊，不手動呼叫 `navigator.serviceWorker.register()`；所有 browser console、page、request、Service Worker error 都是嚴格零錯誤 gate。

### 驗證結果

- `npm ci` — PASS，exit 0，added 524 packages; lockfile unchanged. 安裝腳本安全政策阻擋 esbuild postinstall（見上方），不可解讀為該 install script 已執行。
- `npm run typecheck` — PASS，exit 0。
- `npm run build` — PASS，exit 0；Nuxt 4.7.1、Vite 8.4.1；Workbox precache 14 entries，含 `_payload.json`。
- Chromium 159.0.8154.6、390×844：首次線上開啟自動註冊 SW、active/activate/controller 均確認。清除 HTTP cache 後離線重載，`/_payload.json?_b=<build-id>` 回應 200 且 `fromServiceWorker=true`；頁面安全文案及 disabled control 通過，四類錯誤均為空。
- 使用相同 persistent profile 關閉再開瀏覽器、離線 cold-start 並導覽 `/unknown-route`：SW navigation fallback 顯示首頁內容；IndexedDB 測試資料 reload/offline/更新過程保留。此僅是隔離的 `strawalarm-lifecycle-fixture` browser storage fixture，不代表 Dexie 或產品資料持久化。
- 真正重新 build 的 A/B（B 為隔離副本、改變 theme-color config 後生成）：updatefound 安裝 B 並成為 waiting worker；assertion 確認操作者看不到 update prompt、document 未 reload、A active/controller 保持不變。關閉最後一個 A client 後重開，B activate，離線載入已驗證 B 的 theme-color，並確認 A-only precache entries 被清除、B entries 已加入。此是 M1 gap，沒有新增產品 UX；等待期間使用者沒有提示且不會自動 reload。
- 同一 acceptance 回歸在 `ssr: false` 與 `experimental.payloadExtraction: false` 變體均通過頁面、安全操作、離線 shell 及零錯誤檢查；兩者均沒有抽離 `_payload.json`，因此 payload-specific assertion 不適用。

### Nuxt 設定變體比較（不預設為修復）

在隔離臨時副本生成變體（使用已驗證 repo install，輸出各自獨立；不改 repo 設定）：

```sh
set -euo pipefail
export TMPDIR="${TMPDIR:-$(node -p 'require("node:os").tmpdir()')}"
# Hermes 驗證環境可以此覆寫；僅為測試 temp，不是產品設定。
# export TMPDIR="$HOME/.hermes/cache/scratch"

build_variant() {
  variant="$1"
  label="$2"
  variant_dir="${TMPDIR%/}/strawalarm-variant-${label}-$(node -p 'require("node:crypto").randomUUID().replaceAll("-", "")')"
  variant_log="$(mktemp "${TMPDIR%/}/strawalarm-variant-log.XXXXXX")"
  node tests/build-config-variant.mjs "$variant" "$variant_dir" 2>&1 | tee "$variant_log" >&2
  node -e 'const fs=require("node:fs"); const s=fs.readFileSync(process.argv[1],"utf8"); const m=s.match(/"publicOutput": "([^"]+)"/); if(!m) process.exit(1); process.stdout.write(m[1])' "$variant_log"
}

BUILD_B_PUBLIC="$(build_variant build-b build-b)"
PWA_BUILD_A=.output/public PWA_BUILD_B="$BUILD_B_PUBLIC" npm run test:offline:lifecycle

SSR_PUBLIC="$(build_variant ssr-off ssr-off)"
PWA_TEST_OUTPUT_DIR="$SSR_PUBLIC" PWA_EXPECT_PAYLOAD=false PWA_TEST_PORT=4191 npm run test:offline
PWA_BUILD_A="$SSR_PUBLIC" PWA_BUILD_B="$BUILD_B_PUBLIC" PWA_BUILD_B_THEME_COLOR='#172019' PWA_EXPECT_PAYLOAD=false PWA_TEST_PORT=4192 npm run test:offline:lifecycle

PAYLOAD_PUBLIC="$(build_variant payload-off payload-off)"
PWA_TEST_OUTPUT_DIR="$PAYLOAD_PUBLIC" PWA_EXPECT_PAYLOAD=false PWA_TEST_PORT=4193 npm run test:offline
PWA_BUILD_A="$PAYLOAD_PUBLIC" PWA_BUILD_B="$BUILD_B_PUBLIC" PWA_BUILD_B_THEME_COLOR='#172019' PWA_EXPECT_PAYLOAD=false PWA_TEST_PORT=4194 npm run test:offline:lifecycle
```

每次變體都以新的隨機直接子目錄作為 caller-owned 目的地；builder 用非遞迴 `mkdir` 原子取得所有權，拒絕已存在路徑，成功後保留完整輸出供後續測試，不會先刪除重跑目錄。日誌中的 JSON `publicOutput` 會被擷取並直接傳給後續測試。不要使用固定名稱、`rm -rf` 或把既有目錄交給 builder。

觀察比較（基於實際生成輸出）：baseline `index.html` 約 3,422 bytes，SSR 主標題可在原始 HTML 讀取，另有 `_payload.json`，Workbox 14 entries。`ssr:false` 變體 HTML 約 899 bytes、初始 HTML 無主標題／無 payload、輸出約 10 files / precache 13 entries；Nuxt hydration 後離線仍顯示 UI，但 SEO/無 JS 初始呈現退化，並有 Nuxt 提示未 prerender HTML。`payloadExtraction:false` HTML 約 3,239 bytes，初始主標題保留，但沒有 `_payload.json`、precache 13 entries，build 出現 `NUXT_B7015` full-static payload extraction disabled 警告。兩變體測試未顯示它們是修復既有 query cache bug 的必要條件；依 no-regression 不採用任一設定，保留精確 `^_b$` query matcher。

### Test harness 安全性修復（2026-12-05）

- `tests/harness-security.mjs` 先行 RED：舊 builder 對含 caller-owned sentinel 的既存 destination 回傳非零，但 sentinel 已被刪除（斷言失敗：實際讀取 `null`，預期 `caller-owned-data-must-survive`）。修復後 targeted GREEN：目的地存在時由原子 `mkdir(..., recursive:false)` 回報 `EEXIST`，目錄內容保留。
- `tests/offline-lifecycle.mjs` 先行 RED：於專用 temp root 放置 harmless sentinel，served build 子目錄內建立指向 sibling sentinel 的 symlink；舊 static server 回傳 sentinel bytes，並以 `static server must reject symlink escapes outside the build root` 失敗。修復後 RED/GREEN 對照成為 traversal 404、symlink 404，`sentinelServed=false`。
- lifecycle handler 先 resolve/realpath 候選檔，再用 `relative()` 驗證實際檔案位於 real build root，並對 fallback 的 `index.html` 再驗證。測試不讀取任意 host 檔案。
- Chromium `159.0.8154.6`：baseline、`ssr:false`、`payloadExtraction:false` lifecycle 各自使用真實 Build B 驗證成功；各項 console/page/request/Service Worker error 集合全空。Build B 仍保留於其唯一 temp destination，未在成功後清除。

### Clean install 與歷史 archive 限制

Track A 在本 task worktree（精確 HEAD `7e51e392a761972717506ec05d800f8121a522a2`）執行獨立 `npm ci`，使用非 symlink `node_modules`；同一安裝上 typecheck、static build、baseline offline 與 lifecycle 測試通過，lockfile hash 前後一致。安裝時 esbuild postinstall 依現有 npm `allowScripts` 安全政策被阻擋，詳見 toolchain 結果；沒有降低安全限制。此 clean install 沒重現之前對 shared Nuxt cache 的 `#internal/nuxt/paths` 錯誤；原錯誤觸發條件仍未知，不宣稱已找出其根因。

下列是前一 remediation 階段的歷史 archive 測試（基線 `82c619e6ae9952f02cff273f624a7b44b9fcc763`、symlink 共用依賴），不是本 Track A clean-install 證據：當時 archive build PASS，但不能排除共用 `node_modules/.cache/nuxt` 影響。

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

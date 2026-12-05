# StrawAlarm

離線優先的 iPhone 鬧鐘管理 PWA。設計為 **PWA + iOS Shortcuts + iOS 原生 Clock** 的混合架構：PWA 保存本機資料與管理介面，Shortcuts 作為受限的管理橋接，**真正響鈴只由 iOS 原生 Clock 負責**。

> **目前是預覽（preview）階段，不是可用的鬧鐘產品。**
> 預覽版不提供鬧鐘建立、修改、停用或刪除；尚未有任何鬧鐘功能通過 iPhone 實機驗收。

## 重要聲明

- **真正響鈴只由 iOS 原生 Clock 負責。** 本專案不以任何方式在 PWA 中模擬響鈴。
- **PWA 永不模擬響鈴。** 禁止以 Web Push、`setTimeout`、Service Worker 背景計時或任何瀏覽器計時器作為可靠鬧鐘。
- **預覽版不支援鬧鐘建立、修改或刪除。** 頁面上的操作按鈕為停用狀態。
- **尚未宣稱任何正式網址。** 在 iPhone Gate 經獨立審計 PASS 前，不提供、也不承諾正式網站或正式版本。
- **與 Apple 無關聯。** 本專案非 Apple Inc. 開發、授權或認可。Apple、iPhone、iOS、Shortcuts 與 Clock 為 Apple Inc. 的商標。

## 功能狀態

「iPhone 實測通過」欄位只反映已有可追溯實機證據的結果。目前所有項目皆為 **NO**。

| 功能 | 實作狀態 | iPhone 實測通過 |
|---|---|---|
| 離線優先 PWA 應用殼（Nuxt 4 靜態輸出、Web App Manifest、Workbox 預快取） | 已實作（基線） | NO |
| 預覽 UI 的鬧鐘列表與「尚未啟用」狀態 | 已實作（唯讀說明，無鬧鐘資料） | NO |
| 鬧鐘建立／修改／停用／刪除（預覽 UI） | **未實作**（預覽刻意停用） | NO |
| 本機資料模型與 IndexedDB（Dexie）持久化 | **未實作**（M2） | NO |
| 週期、例外、跳過與 DST 排程引擎 | **未實作**（M2） | NO |
| Shortcuts 橋接協議（Bridge） | **未實作**（M3；目前僅為草案 `docs/shortcuts-protocol.md`） | NO |
| iOS Shortcuts 操作 Clock：Create／Find／Toggle | 未驗證；M0 Phase 1 測試流程已定義，待人工實測 | NO（NOT_TESTED） |
| iOS Shortcuts 操作 Clock：Delete、重複週期、鎖定畫面執行、本機檔案、回呼 | UNKNOWN／Phase 2，未驗證 | NO（NOT_TESTED） |
| 響鈴（iOS 原生 Clock） | 由 iOS 原生 Clock 負責；本專案未接入或控制 | NO |
| 離線重新載入後的完整應用殼（含 Nuxt 預渲染 payload） | 基線未包含修正，待整合後重新驗證 | NO |
| 安全 iOS Shortcuts 測試工具（`/tools/ios-poc/`） | 未併入此基線，僅在整合並部署後提供 | NO |
| GitHub Actions CI／Release／預覽部署工作流程 | 已新增於此分支；尚未在 GitHub 上執行 | NO |
| 正式部署與正式網址 | **未建立** | NO |

### 里程碑與 Gate 狀態

里程碑定義見 [`docs/MILESTONES.md`](docs/MILESTONES.md)。任何里程碑都需要獨立唯讀審計 PASS 才能視為完成；測試通過或任務狀態為 done 本身不代表 Gate PASS。

| 里程碑 | 狀態 |
|---|---|
| M0 Shortcuts／Clock 能力驗證（iPhone 實測） | NOT_TESTED，待人工驗證（BLOCKED） |
| M1 PWA 架構、離線與 UI | BLOCKED（獨立審計未通過） |
| M2 以後 | 未開始，受前置 Gate 約束 |

## 快速開始

需求：Node.js 版本依 [`.nvmrc`](.nvmrc)。詳見 [`docs/INSTALL.md`](docs/INSTALL.md)。

```sh
npm ci              # 依 package-lock.json 安裝，不修改 lockfile
npm run dev         # 開發伺服器
npm run build       # 靜態輸出至 .output/public
npm run typecheck   # Nuxt / TypeScript 型別檢查
```

本 repository 目前沒有 `npm test` 腳本；尚無自動化單元或瀏覽器測試套件。CI 另外執行秘密掃描及其自我測試（見 [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md)）。

## 文件

| 文件 | 內容 |
|---|---|
| [`docs/INSTALL.md`](docs/INSTALL.md) | 開發安裝、預覽安裝、npm 政策 |
| [`docs/SHORTCUTS-SETUP.md`](docs/SHORTCUTS-SETUP.md) | iPhone Shortcuts 測試流程（使用者指南，全部 NOT_TESTED） |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | 架構設計，標示已實作與規劃項目 |
| [`docs/MILESTONES.md`](docs/MILESTONES.md) | 里程碑與驗收 Gate |
| [`docs/TESTING.md`](docs/TESTING.md) | 既有測試與驗收紀錄 |
| [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md) | 開發流程、腳本、CI 概觀 |
| [`docs/RELEASE.md`](docs/RELEASE.md) | 版本政策（SemVer、preview 標籤）與發佈流程 |
| [`docs/shortcuts-protocol.md`](docs/shortcuts-protocol.md) | Shortcuts 橋接協議草案（BLOCKED BY M0，禁止用於真實鬧鐘） |
| [`docs/shortcuts-install-guide.md`](docs/shortcuts-install-guide.md) | 早期 Shortcuts 指南（已由 SHORTCUTS-SETUP.md 取代部分步驟） |
| [`CHANGELOG.md`](CHANGELOG.md) | 版本變更紀錄（Keep a Changelog） |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | 貢獻規範 |
| [`SECURITY.md`](SECURITY.md) | 安全性回報方式 |
| [`LICENSE`](LICENSE) | MIT 授權 |

## 技術棧

- Nuxt 4、Vue 3、TypeScript（strict）
- Pinia（`@pinia/nuxt`）
- Tailwind CSS 4（Vite plugin）
- `@vite-pwa/nuxt` + Workbox：僅負責離線應用殼與靜態資源快取，**絕不負責計時或響鈴**
- Dexie.js（已列為依賴，M2 才會接入資料層）

## 架構原則

1. PWA 保存本機資料、管理介面、週期規則與同步狀態；核心功能須離線可用。
2. Shortcuts 橋接只採用經 iPhone 實測證實的能力；URL scheme 或 x-callback-url 的存在不等於 Clock 鬧鐘 CRUD 可用。
3. 每個原生鬧鐘都需與 StrawAlarm 本機 ID 穩定關聯並可驗證所有權；不猜測、不操作非 StrawAlarm 的鬧鐘。
4. 寫入使用冪等的 operation ID，執行後必須讀回驗證；逾時或中斷時先對帳，不得盲目重試造成重複鬧鐘。
5. 無法由 PWA 或 Shortcuts 在 iOS 可靠完成的事項，須列出人工替代方案並保留人工實機驗收 Gate。

## 安全

請勿在 issue、PR、commit、截圖或文件中張貼 token、私密金鑰、簽名網址（signed URL）、Shortcuts 分享連結或個人鬧鐘資料。安全性問題請依 [`SECURITY.md`](SECURITY.md) 私下回報。

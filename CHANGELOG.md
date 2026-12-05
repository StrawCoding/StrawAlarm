# Changelog

本檔案依 [Keep a Changelog](https://keepachangelog.com/zh-TW/1.1.0/) 格式撰寫，版本號依 [Semantic Versioning](https://semver.org/)。發佈規則見 [`docs/RELEASE.md`](docs/RELEASE.md)。

## [Unreleased]

## [0.1.0-preview.1] - 2026-12-05

> **預覽版，非正式版本。** 本版本沒有任何可運作的鬧鐘功能：不提供鬧鐘建立、修改、停用或刪除；尚未有任何 iPhone 實機 Gate 通過；真正響鈴只由 iOS 原生 Clock 負責，PWA 不模擬響鈴。

### Added

- 基線 PWA 應用殼：Nuxt 4 靜態輸出、Web App Manifest、Workbox 預快取。鬧鐘操作按鈕為停用狀態（「尚未啟用」）。
- 里程碑與 Gate 文件：`docs/MILESTONES.md`、`docs/ARCHITECTURE.md`（標示已實作與規劃項目）、`docs/TESTING.md`。
- iPhone Shortcuts 相關文件：`docs/shortcuts-protocol.md`（草案，BLOCKED BY M0）、`docs/shortcuts-install-guide.md`（早期指南）、`docs/SHORTCUTS-SETUP.md`（測試流程，全部 NOT_TESTED）。
- 公開發佈基線：MIT `LICENSE`、繁體中文 `README.md`、安裝／開發／發佈文件、`SECURITY.md`、`CONTRIBUTING.md`。
- GitHub 工作流程與設定：CI（typecheck、build、秘密掃描、PWA smoke 佔位）、Release（預覽標籤標記為 Pre-release）、手動預覽部署（僅上傳產物並列出手動步驟）、Dependabot、Issue 與 PR 模板。
- 秘密掃描器 `scripts/secret-scan.sh` 與其自我測試 `scripts/tests/secret-scan-selftest.sh`。

### Notes

- 上列「安全 iOS Shortcuts 測試工具」與「離線 Nuxt 預渲染 payload 修正」為已開發的獨立變更，**尚未併入本版本的基線分支**；待整合並重新驗證後才會成為本版本實際內容。在此之前，PWA 離線重新載入的完整性不得視為已驗證。
- 本版本的 iPhone Gate 全部為 NOT_TESTED／BLOCKED，不得解讀為鬧鐘功能已驗證。
- `npm audit` 對既有依賴回報漏洞，尚未清零（見 `docs/TESTING.md`）。

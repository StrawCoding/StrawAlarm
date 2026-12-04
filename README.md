# StrawAlarm

離線優先的 iPhone 鬧鐘管理 PWA，預定以 *PWA + iOS Shortcuts + iOS 原生 Clock* 混合架構運作。真正響鈴由 iOS 原生鬧鐘負責；禁止用 Web Push、`setTimeout` 或 Service Worker 背景計時替代鬧鐘。

## 目前狀態

- 專案已建立 Nuxt 4 + TypeScript + Pinia + Tailwind CSS + Dexie.js + Workbox 基礎。
- M0（Shortcuts / Clock 能力驗證）優先執行；M0 結果及獨立審計尚未完成。
- 預覽 UI 刻意不提供鬧鐘建立、修改、停用或刪除操作。尚未驗證前不得用此預覽控制 iPhone 鬧鐘。
- 尚未連接遠端 Git、CI/CD 或正式部署；無付費 Apple Developer 帳號、IPA 簽名／續簽是設計約束，不代表目前已實測可達成全部 CRUD。

## 技術棧

- Nuxt 4 / Vue / TypeScript（strict）
- Pinia（Nuxt module）
- Tailwind CSS 4（Vite plugin）
- IndexedDB（Dexie.js；M2 接入）
- `@vite-pwa/nuxt` + Workbox（僅離線應用殼與靜態資源快取，絕不負責計時／響鈴）

## 開發

```sh
npm install
npm run dev
npm run build
```

## 架構原則

1. PWA 保存本機資料、管理 UI、週期規則與同步狀態；核心功能須離線可用。
2. Shortcuts Bridge 僅在 M0 驗證其真實支援能力後定案。URL scheme / x-callback-url 的存在不等於 Clock 鬧鐘 CRUD 可用。
3. 每個原生鬧鐘都需穩定關聯 StrawAlarm 本機 ID、明確所有權與已驗證快照。不得猜測或操作不屬於 StrawAlarm 的鬧鐘。
4. 寫入採冪等 operation ID；執行後讀回驗證；遇到逾時／中斷先 reconcile，不能盲目重試造成重複鬧鐘。
5. 任何不能由 PWA/Shortcuts 在 iOS 可靠完成的事項，須列出人工操作替代方案並保留人工實機驗收 gate。

## 里程碑與 Gate

M0 Shortcuts/Clock 可行性 PoC → M1 PWA 離線基礎與 UI → M2 Dexie 資料模型及排程引擎 → M3 Bridge protocol → M4 原生鬧鐘 CRUD／同步／ownership → M5 跳過與暫時覆寫 → M6 恢復、安全及自動化測試 → M7 iPhone 實機驗收、文件及 CI/CD。

每個里程碑必須有獨立唯讀審計通過才可標完成；依賴此結果的後續任務保持受 gate 約束。任何需要真機操作的驗收以「待人工驗證」記錄，不以模擬器、單元測試或文件推論冒充實機證據。詳見 `docs/MILESTONES.md`、`docs/ARCHITECTURE.md`、`docs/shortcuts-protocol.md`。

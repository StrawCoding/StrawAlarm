# M0–M7 里程碑與驗收 Gates

看板：Hermes Kanban `strawalarm`。每個 milestone 實作卡均有配對的獨立唯讀審計卡；審計 PASS 才能關閉該階段及允許依賴任務解鎖。`done` 狀態或測試通過本身不代表 gate PASS。

| 里程碑 | 依賴 | Gate 必要證據 |
|---|---|---|
| M0 Shortcuts 能力驗證／PoC | — | Apple 一手文件與 iPhone 實測分開；建/查/改/停用/刪除、週期、鎖屏自動化、本機資料及回傳結果逐項 PASS/FAIL/UNKNOWN；安全 ownership 測試；未實測項待人工驗證；獨立審計 PASS。 |
| M1 PWA 架構／離線／UI | 可與 M0 的研究並行，不能啟用未驗證鬧鐘操作 | Nuxt 4 + TS + Pinia + Tailwind + Workbox；首載後離線開啟；離線 UI 誠實顯示狀態；不使用背景計時；Playwright 瀏覽器驗收和獨立審計 PASS。 |
| M2 IndexedDB／週期引擎 | M0 audit + M1 audit | Dexie migration、純函式 recurrence、例外/DST/時區單元測試、無 setTimeout/Background sync alarm path；獨立審計 PASS。 |
| M3 Shortcuts Bridge 協議 | M0 audit + M2 audit | 協議只包含實測能力；冪等、重放、schema、回呼遺失與失敗安全測試；iPhone 回跳/資料交換需要實機證據；獨立審計 PASS。 |
| M4 原生 CRUD／同步／ownership | M3 audit | CRUD 真機證據逐項；非所有鬧鐘保護與讀回驗證；權限拒絕/失敗測試；獨立審計 PASS。 |
| M5 跳過／暫時覆寫／恢復 | M4 audit | occurrence 級別測試、重啟/逾時/時區變更對帳；不改動非所有鬧鐘；真機重啟驗收；獨立審計 PASS。 |
| M6 可靠性／安全／完整自動化測試 | M5 audit | 錯誤注入、冪等與災難恢復、權限撤銷、攻擊面、完整測試原始結果；獨立審計 PASS。 |
| M7 實機驗收／文件／CI-CD | M6 audit | 使用者指定/核准的 iPhone 實測 checklist 全部完成；完整文件和可重現部署；不擅自公開發布；獨立審計 PASS。 |

## 人工驗收分流

- `PASS`：該項依要求在指定 iPhone/iOS 上有可追溯實際證據。
- `FAIL`：實測結果不符合要求，保持 gate 關閉並做有證據的替代方案分析。
- `待人工驗證`：此環境無法取得 iPhone／需要使用者點按/鎖屏/權限授權；未完成前不得關閉真機 gate。
- `UNKNOWN`：文件或工具不能證實，不能推論可用。

不得把 simulator、browser automation、Mock、Unit test 或 Shortcuts 桌面 UI 擷取當成 iPhone 響鈴實測。

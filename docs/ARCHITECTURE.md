# StrawAlarm 架構（M0/M1 設計草案）

## 設計目標與非目標

- 使用 Nuxt 4 PWA 管理鬧鐘資料與排程規則，核心資料保存在裝置 IndexedDB；斷網時仍可查看、編輯本機計畫。
- iOS 原生 Clock 負責系統級響鈴；PWA 不聲稱能在 Safari 背景執行可靠計時。
- 不要求付費 Apple Developer 帳號、IPA 簽名或週期性續簽。是否能完整做到 iOS 鬧鐘 CRUD，必須以 M0 的捷徑實測決定；不預設可行。
- 禁止 Web Push、setTimeout、Service Worker 背景計時作可靠鬧鐘。

## 元件與信任邊界

1. **Nuxt PWA UI**：離線應用殼、日常操作介面、使用者確認和錯誤呈現。瀏覽器權限與 IndexedDB 資料視為不可信輸入，需 schema 驗證。
2. **Local Repository（M2）**：Dexie/IndexedDB 是排程與操作紀錄的本機權威資料庫。使用版本化 migration、transaction、操作日誌及資料匯出／備份。
3. **Recurrence Engine（M2）**：純函式計算本地日期／時區中的 occurrence，明確處理 DST 跳時/重複時刻、weekday、例外日、跳過與暫時覆寫。它只產生「該同步哪些鬧鐘」的計畫，不負責喚醒裝置。
4. **Shortcuts Bridge（M0/M3，未定案）**：可能透過使用者安裝的捷徑及 Apple 支援的 URL/x-callback 流程交換有限資料。僅實測成功的動作可進協議；回呼可能造成頁面切換，不能假設背景或無互動可靠性。
5. **iOS Clock**：唯一系統鬧鐘響鈴來源。Bridge 結果需讀回並驗證；錯誤、取消、裝置離線或權限阻擋都需如實回報。

## 操作生命週期（預定）

`PWA intent → 本機持久化 pending operation → 使用者啟動/確認 Shortcut → 驗證輸入與 ownership → 呼叫已驗證的原生操作 → 回傳結果 → 重新查詢 → 對帳 → commit operation`

不得先把外部操作標記成功再回讀。短路／超時／無回呼時狀態維持 unknown/pending，下一輪先查詢 reconcile，不能盲目重送。

## Ownership、安全與冪等

- 每筆本機 alarm UUID 與外部 Clock 識別之對應只有在 M0 確認 API/Shortcut 可穩定保存後才定案。
- 刪除必須同時滿足：穩定匹配外部 ID、ownership marker 可驗證、目前狀態符合預期版本；否則拒絕操作，保留人工處理。
- 每個 mutation 帶唯一 `operationId`、revision/expected-state；重複請求回傳已記錄結果。對帳後才允許 retry。
- Shortcut 輸入需限制長度與 schema、檢查命令 allowlist、拒絕未知欄位；不得把不可信文字拼成 URL 或可執行內容。
- 不從遠端載入/同步任何鬧鐘資料；首期 local-only。

## 離線策略

- Workbox 僅預快取靜態 UI、字型、圖示及 app shell；網頁 navigation fallback 不代表伺服器端功能離線。
- 使用者資料與待同步操作存 IndexedDB。PWA 必須在首次成功載入後可離線開啟，不能把 service worker 任務當排程器。
- iOS Shortcut 執行時可用資料來源、跨 App 本機檔案通道及其鎖屏限制須由 M0/M7 實測；不假設 PWA 和 Shortcuts 可直接共享 IndexedDB。

## 主要故障模式

| 故障 | 安全行為 |
|---|---|
| Shortcut 未安裝、被取消或呼叫失敗 | 留下 pending/failed 記錄並顯示原因，不宣稱已同步 |
| 回呼遺失／重複 | 以 operationId 去重；查詢現況再 reconcile |
| 時區/DST 變更 | 重新計算未來 occurrence；不得依賴 setTimeout |
| IndexedDB 暫時不可用／quota | 不發原生 mutation；提供匯出/復原指引 |
| 外部鬧鐘無 ownership 或 match 不唯一 | fail closed，不修改/刪除 |
| 使用者在 Clock 手動改動 | 偵測差異，要求明確選擇採用哪一邊；不得靜默覆寫 |

## 部署

靜態 PWA hosting 是預設方向，CI/CD 目標和網域尚未指定，因此 M7 再定案。任何部署不得加入可靠鬧鐘背景服務或對本機資料的伺服器依賴。

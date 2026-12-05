# StrawAlarm 架構

本文件描述目前設計，並明確標示 **已實作**、**規劃中** 與 **未實作／禁止** 的項目。除非標示為「已實作」，否則都不是可運作的功能。

狀態標記：

- **已實作**：程式碼存在於本 repository 的基線分支。
- **規劃中**：已有設計，尚無實作或尚未通過 Gate。
- **未實作**：目前沒有對應程式碼，預覽版刻意不提供。
- **禁止**：設計約束，任何實作都不得違反。

## 1. 設計目標與非目標

目標：

- 以 Nuxt 4 PWA 管理鬧鐘資料與排程規則；資料保存在裝置 IndexedDB（規劃中，M2）。
- 離線時仍可開啟應用殼並查看本機狀態。
- 系統級響鈴完全交給 iOS 原生 Clock。

非目標與禁止事項：

- **禁止** 以 Web Push、`setTimeout`、Service Worker 背景計時或任何瀏覽器計時器作為可靠鬧鐘。**PWA 永不模擬響鈴。**
- **禁止** 假設 Safari 或 PWA 能在背景可靠計時。
- **未實作**：預覽版不支援鬧鐘建立、修改或刪除。
- 不要求付費 Apple Developer 帳號、IPA 簽名或週期性續簽。是否能完整做到 iOS 鬧鐘 CRUD，必須以 M0 的 iPhone 實測決定；目前**不預設可行**。
- 首期為 local-only：**禁止** 從遠端載入或同步鬧鐘資料。

## 2. 元件總覽

| 元件 | 狀態 | 說明 |
|---|---|---|
| Nuxt PWA 應用殼（UI） | 已實作（基線） | 靜態輸出、manifest、Workbox 預快取；鬧鐘操作按鈕停用。 |
| Service Worker（Workbox） | 已實作（基線） | 僅快取靜態資源與應用殼，**不負責計時或響鈴**。 |
| 本機 Repository（Dexie／IndexedDB） | 規劃中（M2） | 本機權威資料庫，使用版本化 migration、transaction 與操作紀錄。依賴已列於 `package.json`，尚未接入。 |
| 週期引擎（Recurrence Engine） | 規劃中（M2） | 純函式計算本地日期與時區中的 occurrence，處理 DST、weekday、例外與跳過。只產生「該同步哪些鬧鐘」的計畫。 |
| Adapter 架構（M2A 名稱） | 規劃中 | 將 Bridge 與原生操作隔離的介面層，讓不同實作（例如 Shortcuts 或其他已驗證途徑）可替換。目前僅為設計，`MILESTONES.md` 尚未定義此子里程碑的 Gate。 |
| Shortcuts Bridge | 規劃中（M0／M3） | 僅在 M0 驗證後才定案；目前只有草案 [`shortcuts-protocol.md`](shortcuts-protocol.md)。 |
| iOS 原生 Clock | 外部系統 | 唯一的系統鬧鐘響鈴來源。Bridge 結果必須讀回並驗證。 |

## 3. 資料與控制流程

```
使用者在 PWA 中提出意圖
  → 本機持久化 pending operation（規劃中，M2）
  → 使用者明確啟動／確認 Shortcut（禁止背景自動執行）
  → 驗證輸入 schema 與 ownership（規劃中）
  → 呼叫已通過 M0 驗證的原生操作（規劃中，M0 Phase 1 尚未通過）
  → 回傳結果（可能遺失）
  → 重新查詢 Clock 狀態
  → 對帳並 commit operation
```

規則：

- **禁止** 先把外部操作標為成功，再回頭讀回。
- 逾時、取消、回呼遺失或裝置離線時，狀態維持 `unknown` 或 `pending`；下一輪先查詢並對帳，**不得盲目重送**。

## 4. Ownership、安全與冪等（禁止違反）

- 每筆本機鬧鐘 UUID 與外部 Clock 識別的對應，只有在 M0 確認 Shortcuts 能穩定保存後才定案。在此之前，任何寫入都不得進行。
- 刪除必須同時滿足：外部 ID 穩定匹配、ownership marker 可驗證、目前狀態符合預期版本。任何一項不成立就拒絕操作並保留給人工處理。
- 每個 mutation 帶唯一 `operationId` 與 expected revision；重複請求回傳已記錄結果，不產生第二次副作用。
- Shortcut 輸入需限制長度與 schema，檢查動作 allowlist，拒絕未知欄位；**不得** 把不可信文字拼接成 URL 或可執行內容。
- 協議不得包含個人識別資訊、密碼、雲端 token 或伺服器祕密。
- 不能由 PWA 或 Shortcuts 可靠完成的事項，必須列出人工替代方案並保留人工實機驗收 Gate。

## 5. 離線策略

- Workbox 僅預快取靜態 UI、字型、圖示與應用殼。Navigation fallback 只代表應用殼可開啟，**不代表伺服器功能離線**（本專案沒有伺服器功能）。
- 使用者資料與待同步操作規劃存放於 IndexedDB（M2）。目前基線沒有使用者資料。
- Service Worker 絕不作為排程器。
- Shortcut 執行時可用的資料來源、跨 App 本機檔案通道以及鎖屏限制，必須在 M0／M7 以實機測試；**不假設** PWA 與 Shortcuts 可直接共享 IndexedDB。
- 基線分支的 Workbox 設定尚未包含 Nuxt 預渲染 payload 的快取參數修正；離線重新載入的完整驗證需待該修正整合後再次執行。

## 6. 主要故障模式

| 故障 | 安全行為 |
|---|---|
| Shortcut 未安裝、被取消或呼叫失敗 | 留下 pending／failed 記錄並顯示原因，不宣稱已同步。 |
| 回呼遺失或重複 | 以 operationId 去重；查詢現況後再對帳。 |
| 時區或 DST 變更 | 重新計算未來 occurrence；不依賴 `setTimeout`。 |
| IndexedDB 暫時不可用或配額不足 | 不發出原生 mutation；提供匯出與復原指引。 |
| 外部鬧鐘無 ownership 或匹配不唯一 | fail closed，不修改、不刪除。 |
| 使用者在 Clock 手動變更 | 偵測差異，要求使用者明確選擇採用哪一邊；不得靜默覆寫。 |

## 7. 部署

- 目前的產物是純靜態 PWA（`.output/public`）。預設方向為靜態託管。
- 本 repository 尚未指定正式網域或主機。`deploy-preview.yml` 只上傳建置產物並列出手動步驟；正式部署流程尚未建立。
- 任何部署都**不得** 加入可靠鬧鐘背景服務，也**不得** 讓本機資料依賴伺服器。

## 8. 里程碑與 Gate

M0（Shortcuts／Clock 能力驗證）→ M1（PWA 離線基礎與 UI）→ M2（Dexie 與排程引擎）→ M3（Bridge 協議）→ M4（原生 CRUD、同步、ownership）→ M5（跳過與暫時覆寫）→ M6（可靠性、安全與測試）→ M7（iPhone 實機驗收、文件與 CI/CD）。

每個里程碑需要獨立唯讀審計 PASS 才能視為完成。詳見 [`MILESTONES.md`](MILESTONES.md)。

目前狀態：M0 的 iPhone 實測為 NOT_TESTED；M1 為 BLOCKED；M2 以後尚未開始。

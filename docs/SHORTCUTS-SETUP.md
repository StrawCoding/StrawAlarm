# iPhone Shortcuts 測試流程（使用者指南）

> **狀態：全部能力為 NOT_TESTED 或 UNKNOWN。** 本文件不代表 iOS Shortcuts 能建立、查詢、修改或刪除 Clock 鬧鐘；未經 iPhone 實機測試，任何項目都不得視為可用。
>
> **本文件優先。** `docs/shortcuts-install-guide.md` 中「預先建立測試鬧鐘」與「先列出既有鬧鐘清單」的指示不適用於 Phase 1，請勿依循。

## 1. 目的與範圍

這是給測試者的操作指南，用來在 **你自己的 iPhone** 上逐項確認 Apple 官方 Shortcuts 是否真的能管理 Clock 鬧鐘。結果將決定 StrawAlarm 的橋接設計是否可行（見 [`MILESTONES.md`](MILESTONES.md) 的 M0 Gate）。

- **Phase 1 只包含三個動作：`StrawAlarm-Create`、`StrawAlarm-Find`、`StrawAlarm-Toggle`。**
- **Phase 1 沒有 Delete。** Delete、重複週期、鎖定畫面執行、本機 JSON 檔案、x-callback 回呼、離線排程與 DST 都屬於 Phase 2，目前為 UNKNOWN。
- 原生 Clock 是**唯一**的響鈴來源。本流程不測試 PWA 響鈴，PWA 永遠不會模擬響鈴。
- 瀏覽器操作、模擬器、文件或匯入資料都**不能**取代 iPhone 實測證據。

## 2. 能力矩陣

| 能力 | 目前狀態 | 說明 |
|---|---|---|
| Shortcuts 中存在 Clock 的 Create 類動作 | UNKNOWN | 必須以目標 iPhone 畫面上的實際動作名稱為準，不可沿用第三方別名。 |
| Create：建立一個唯一測試鬧鐘 | NOT_TESTED | 只建立一個以 UUID 為標籤的一次性鬧鐘。 |
| Find：以精確標籤查詢 | NOT_TESTED | 只記錄匹配數量。 |
| Toggle：明確設為啟用或停用 | NOT_TESTED | 僅在 Create 與 Find 皆 PASS 後才可測。 |
| Delete | UNKNOWN（Phase 2） | 不在 Phase 1 範圍。 |
| 重複週期與星期對應 | UNKNOWN（Phase 2） | |
| 鎖定畫面自動執行 | UNKNOWN（Phase 2） | 即使自動化設定允許，個別動作仍可能需要使用者確認。 |
| 讀寫本機檔案或剪貼簿 | UNKNOWN（Phase 2） | 不假設能讀取 PWA 的 IndexedDB。 |
| x-callback-url 成功／失敗回呼 | UNKNOWN（Phase 2） | 回呼可能造成頁面切換，且可能遺失。 |
| 冪等（同一 operation ID 不重複生效） | NOT_TESTED（Phase 2） | |

官方參考（僅證明通用功能存在，不證明 Clock 動作可用）：

- 由 URL 執行捷徑：<https://support.apple.com/guide/shortcuts/run-a-shortcut-from-a-url-apd624386f42/ios>
- x-callback-url：<https://support.apple.com/guide/shortcuts/use-x-callback-url-apdcd7f20a6f/ios>
- 自動化（含「允許鎖定時執行」）：<https://support.apple.com/guide/shortcuts/add-automations-apdfbdbd7123/ios>

## 3. 安全規則（fail-closed）

以下任一條件不成立，就**立即停止**，並在紀錄中標示 `UNSUPPORTED` 或 `UNKNOWN`：

1. 無法在 Shortcuts 中找到與 Clock 鬧鐘相關的動作 → 記為 UNSUPPORTED，停止。**不得以手動在 Clock 建立鬧鐘來冒充捷徑支援。**
2. 查詢結果不是**恰好一筆**精確標籤匹配 → 停止，不得進行 Toggle。
3. 無法確認目標鬧鐘是本次測試建立的 → 停止，由你在 Clock 中手動處理。
4. 任何時候都**不得**對非本次建立的鬧鐘執行 Create 以外的寫入動作，包括你的家庭、工作、睡眠或其他個人鬧鐘。
5. Toggle 前若剛才的 Create 或 Find 結果已失效（例如重新執行捷徑、切換裝置、重新開啟工具），所有相關 PASS 與所有權確認都要重設為 NOT_TESTED，重新測試。
6. 不得匯入來源不明的 `.shortcut` 檔案，不得加入長時間 Wait、背景 JavaScript、Web Push 或網路寫入。

### 禁止事項

- **不要修改 iPhone 的系統時間、日期或時區**，也不要為了測試而更改任何裝置時鐘設定。
- **不要碰非 StrawAlarm 的鬧鐘。** 不要刪除、停用、修改或截圖其他鬧鐘。
- **不要預先建立任何測試鬧鐘**，所有鬧鐘只能由本次 Create 步驟產生。
- **不要授權 Shortcut 刪除「所有鬧鐘」。**
- 不要把 Shortcuts 分享連結、簽名網址或個人資料貼到任何 issue、PR 或文件。

## 4. 測試前準備

1. 記錄以下資訊：iPhone 型號、iOS 完整版本與 build 號、Shortcuts App 版本、語言與地區、測試日期。
2. **不要** 在前置步驟開啟 Clock 鬧鐘列表，也不要逐一檢視或截圖既有鬧鐘。所有查詢只使用步驟 3、4 的精確 UUID 標籤。
3. 準備好測試用的 UUID 標籤。若使用測試嚮導，嚮導會產生新的 UUID 標籤；嚮導（`/tools/ios-poc/` 路徑）尚未併入本 repository 基線，在此分支不存在，只會在整合並部署預覽版後提供。在那之前請勿搜尋其網址。

## 5. Phase 1 六步流程

### 步驟 1：確認安全規則

閱讀第 3 節，確認每一條都理解。

### 步驟 2：記錄裝置與標籤

填入第 4 節的裝置資訊，並取得**本次新產生**的 UUID 標籤，格式為 `StrawAlarm-PoC-<UUID>`。此步驟不得先在 Clock 建立鬧鐘。

### 步驟 3：Create（建立）

1. 在 Shortcuts 中搜尋與 Clock 鬧鐘建立相關的動作。
2. **動作名稱必須逐字使用你的 iPhone 畫面上顯示的名稱。** 若網路文件或第三方教學使用不同名稱（例如第三方 App 的別名），請在紀錄中分開標示來源，不得當成 iPhone 上的名稱。
3. 找不到動作 → 記為 `UNSUPPORTED`，停止。
4. 若找到動作，建立名為 `StrawAlarm-Create` 的捷徑，只包含一個 Clock 建立動作，標籤設為步驟 2 的 UUID 標籤；時間與重複設定採用最小值（一次性），參數不明確的欄位記為 UNKNOWN，不要猜測。
5. **手動執行一次。**
6. 打開 Clock App，只在畫面中定位**本次 UUID 標籤**的那一筆，確認恰好一筆且是本次建立。Clock 列表無法依標籤篩選，因此可能會經過其他鬧鐘的列，但**不得截圖、記錄或操作其他鬧鐘**；截圖只能裁切到本次測試項目。Clock 列表只用於確認本次那一筆，不逐一檢視或滾動記錄其他鬧鐘；Create 的判定以 Find 捷徑的匹配數為準。
7. 結果記為 PASS（恰好一筆、標籤精確）、FAIL（實際結果不符）或 UNSUPPORTED。

### 步驟 4：Find（查詢）

1. 建立名為 `StrawAlarm-Find` 的捷徑，使用與步驟 3 完全相同的精確標籤查詢。
2. 手動執行，記錄**匹配數量**。
3. 只有當匹配數量恰好為 1 時繼續；否則停止。
4. 不要列舉、記錄或截圖其他鬧鐘。

### 步驟 5：Toggle（明確切換）

前提：步驟 3 與步驟 4 皆為 PASS，且匹配數量恰好為 1。

1. 在本次工作階段中，**再次確認**目標鬧鐘是本次 UUID 標籤的那一筆。
2. 建立名為 `StrawAlarm-Toggle` 的捷徑，明確設定啟用狀態為 `true` 或 `false`（不可只做「切換」）。
3. 只針對該標籤執行一次。
4. 重新執行 Find 或在 Clock 中讀回，記錄狀態是否符合預期。
5. 結果記為 PASS、FAIL 或 UNSUPPORTED。

禁止盲目 Toggle；任何條件不明確時停止。

### 步驟 6：檢視與記錄

1. 逐項核對每個 PASS 是否有真機證據（截圖或錄影，已遮蔽私人資訊）。
2. 將結果依 `NOT_TESTED`、`PASS`、`FAIL`、`UNSUPPORTED`、`UNKNOWN` 分類。`PASS` 只適用於測試時的裝置與 iOS build。
3. Phase 1 不包含刪除。測試用鬧鐘的清理由你在 Clock App 中**手動**完成，且只能刪除**精確符合本次 UUID 標籤**的那一筆。若無法確定，保留鬧鐘並停止，交由使用者決定。

## 6. 結果狀態定義

| 狀態 | 意義 |
|---|---|
| `NOT_TESTED` | 預設值，尚未在 iPhone 上測試。 |
| `PASS` | 有真機操作與可追溯證據，符合預期。 |
| `FAIL` | 實測結果不符合預期；保留證據，不得推論成功。 |
| `UNSUPPORTED` | 裝置上找不到對應動作，或安全條件不足而停止。 |
| `UNKNOWN` | 文件或工具無法證實，不得推論可用。 |

## 7. 與 StrawAlarm 的關係

- PWA 的 IndexedDB 與 Shortcuts 可存取的資料是不同儲存空間，在實測證實前不得假設可以互通。
- 本流程的任何結果都**不會**讓 StrawAlarm 預覽版開始建立或修改鬧鐘。預覽版仍然停用鬧鐘操作。
- Gate 判定依 [`MILESTONES.md`](MILESTONES.md)：需要獨立唯讀審計 PASS 才能關閉 M0；實測紀錄本身不等於 Gate PASS。

## 8. 相關文件

- [`shortcuts-install-guide.md`](shortcuts-install-guide.md)（早期指南，部分步驟已被本文件取代）
- [`shortcuts-protocol.md`](shortcuts-protocol.md)（橋接協議草案，BLOCKED BY M0）
- [`ARCHITECTURE.md`](ARCHITECTURE.md)
- [`MILESTONES.md`](MILESTONES.md)

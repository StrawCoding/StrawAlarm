# iPhone Shortcuts 安裝／實測指南（M0 草案）

> **已由 [`SHORTCUTS-SETUP.md`](SHORTCUTS-SETUP.md) 取代 Phase 1 操作步驟。** 本檔保留為早期研究紀錄。若兩者衝突，以 `SHORTCUTS-SETUP.md` 為準；本檔中「預先建立測試鬧鐘」與「先列出既有鬧鐘清單」的指示已不再適用，請勿依循。

**本指南尚非可直接控制鬧鐘的成品捷徑。** M0 尚未完成；在建立/修改/刪除等操作尚未經實機及獨立審計前，不提供會觸碰真實 Clock 鬧鐘的捷徑下載物，避免誤改既有鬧鐘。

## 準備

1. 記錄 iPhone 型號、iOS 完整版本、Shortcuts app 版本、地區/語言、裝置鎖定狀態。
2. 不得預先建立任何測試鬧鐘，也不需要逐一列出既有鬧鐘；測試鬧鐘只能由 Create 步驟產生，見 `SHORTCUTS-SETUP.md`。
3. 不要以既有家庭、工作或睡眠鬧鐘作測試對象；不要授權任何 Shortcut 刪除「所有鬧鐘」；不要修改裝置時間或時區。
4. 截圖/錄影記錄每個 Shortcuts action 搜尋結果、action 欄位與回傳內容；只記錄本次測試標籤的結果，**不要截圖執行前後的 Clock 鬧鐘清單**。遮蔽私人資訊。

## M0 早期草案測試矩陣（僅供參考）

> 本矩陣為早期草案，部分列要求「完整清單」或「前後鐘清單」，**已不適用**。Phase 1 只依 `SHORTCUTS-SETUP.md` 執行（Create／Find／Toggle，精確標籤查詢，不列舉其他鬧鐘）。Update、Disable、Delete、Repeat、鎖定畫面執行、本機檔案、回呼與冪等均屬 Phase 2，目前為 UNKNOWN／NOT_TESTED。

| Case | 測試 | 通過證據 |
|---|---|---|
| CRUD-Create | 是否有官方 Clock action 建立唯一一次性測試鬧鐘；標籤是否精確 | Shortcut action 設定 + 精確標籤的 read-back |
| CRUD-Read | 是否可以精確標籤查詢並識別唯一 StrawAlarm 測試項（Phase 1 只做 Find） | 精確標籤的匹配數量；不記錄其他項目 |
| CRUD-Update | Phase 2：改測試鬧鐘時間/標籤後讀回 | UNKNOWN（未測） |
| CRUD-Disable | Phase 2：只停用測試鬧鐘後讀回狀態（Phase 1 以 Toggle 取代） | UNKNOWN（未測） |
| CRUD-Delete | Phase 2：僅刪除明確標記的測試鬧鐘 | UNKNOWN（未測；Phase 1 無 Delete） |
| Repeat | 週期 recurrence 與 weekday mapping | Clock 顯示 weekday 及語系正確 |
| Locked | 設定 allow running when locked；鎖屏觸發自動化 | 鎖屏/重鎖操作錄影、實際執行結果及提示狀態 |
| Local data | Shortcut 讀寫測試 JSON/文字檔或 clipboard 的實際可行途徑 | 路徑/授權提示、原文 round-trip；不假設能讀 PWA IndexedDB |
| Return | x-callback success/error/cancel 是否可回到 PWA 並取回結果 | 可重現的 callback URL query、頁面回跳及 payload |
| Idempotency | Phase 2：同一 operation ID 重複送出，不產生重複或多次 mutation | UNKNOWN（未測） |
| Ownership | 不得觸碰非 StrawAlarm 鬧鐘；所有寫入必須先確認精確所有權 | 以精確標籤拒絕不匹配的操作 |

## 安全清理

僅在目標鬧鐘明確為本次建立、唯一對應、ownership marker 與測試記錄相符時刪除。若查詢、回呼或所有權識別不確定，停止操作並由使用者在 Clock 手動清理。不要清除任何其他鬧鐘/automation。

## Apple 官方能力索引

以 Apple Shortcuts User Guide 的 Clock action 頁面及 Alarm automation、run shortcut URL scheme、x-callback-url 頁面為準。M0 報告需提供每條引用的實際 URL/存取日期與對應結論；單靠搜尋片段或文件提及捷徑不等於該動作存在或可鎖屏運作。

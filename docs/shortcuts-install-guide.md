# iPhone Shortcuts 安裝／實測指南（M0 草案）

**本指南尚非可直接控制鬧鐘的成品捷徑。** M0 尚未完成；在建立/修改/刪除等操作尚未經實機及獨立審計前，不提供會觸碰真實 Clock 鬧鐘的捷徑下載物，避免誤改既有鬧鐘。

## 準備

1. 記錄 iPhone 型號、iOS 完整版本、Shortcuts app 版本、地區/語言、裝置鎖定狀態。
2. 建立只用於測試的時間提醒；先人工確認 Clock 現有鬧鐘清單並記錄數量/標籤。
3. 不要以既有家庭、工作或睡眠鬧鐘作測試對象；不要授權任何 Shortcut 刪除「所有鬧鐘」。
4. 截圖/錄影記錄每個 Shortcuts action 搜尋結果、action 欄位、允許鎖定時執行的設定、執行前後 Clock 狀態與回傳內容。遮蔽私人資訊。

## M0 逐項測試矩陣（待使用者 iPhone 操作）

| Case | 測試 | 通過證據 |
|---|---|---|
| CRUD-Create | 是否有官方 Clock action 建立唯一測試鬧鐘；標籤/週期是否準確 | Shortcut action 設定 + Clock 清單 read-back |
| CRUD-Read | 是否可查詢/篩選鬧鐘並識別唯一 StrawAlarm 測試項 | 完整輸出 + 不匹配項未被觸碰 |
| CRUD-Update | 改測試鬧鐘時間/標籤後讀回 | 執行前後快照及唯一匹配證據 |
| CRUD-Disable | 只停用測試鬧鐘後讀回狀態 | 狀態變化確認 |
| CRUD-Delete | 僅刪除明確標記的測試鬧鐘，並確認其餘項不變 | 前後鐘清單、刪除目標識別 |
| Repeat | 週期 recurrence 與 weekday mapping | Clock 顯示 weekday 及語系正確 |
| Locked | 設定 allow running when locked；鎖屏觸發自動化 | 鎖屏/重鎖操作錄影、實際執行結果及提示狀態 |
| Local data | Shortcut 讀寫測試 JSON/文字檔或 clipboard 的實際可行途徑 | 路徑/授權提示、原文 round-trip；不假設能讀 PWA IndexedDB |
| Return | x-callback success/error/cancel 是否可回到 PWA 並取回結果 | 可重現的 callback URL query、頁面回跳及 payload |
| Idempotency | 同一 operation ID 重複送出，不產生重複或多次 mutation | 兩次執行的操作紀錄與 Clock read-back |
| Ownership | 未標記/非 StrawAlarm 測試鬧鐘作負向案例 | 確認任何 mutation 都被拒絕 |

## 安全清理

僅在目標鬧鐘明確為本次建立、唯一對應、ownership marker 與測試記錄相符時刪除。若查詢、回呼或所有權識別不確定，停止操作並由使用者在 Clock 手動清理。不要清除任何其他鬧鐘/automation。

## Apple 官方能力索引

以 Apple Shortcuts User Guide 的 Clock action 頁面及 Alarm automation、run shortcut URL scheme、x-callback-url 頁面為準。M0 報告需提供每條引用的實際 URL/存取日期與對應結論；單靠搜尋片段或文件提及捷徑不等於該動作存在或可鎖屏運作。

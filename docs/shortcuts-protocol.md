# Shortcuts Bridge Protocol（提案，未通過 M0，禁止用於真實鬧鐘操作）

**狀態：DRAFT / BLOCKED BY M0.** 文件不代表 iOS Shortcuts 支援鬧鐘 CRUD，也不應被視為現行 API。任何不受 Apple 文件支持或尚未在 iPhone 實機驗證的能力列為 UNKNOWN。M0 驗證後才可凍結協議。

## 候選交換流程

1. PWA 生成 JSON 請求，明確由使用者點擊「交給捷徑執行」；不得偷偷自動執行。
2. 用 Apple 官方支援且 M0 實測可用的方式將文字輸入 Shortcut（候選：Shortcuts URL scheme；只能用官方定義參數）。
3. Shortcut 驗證 version、operationId、action allowlist、必要欄位、長度與 ownership token。拒絕任何無法安全匹配 ownership 的 mutation。
4. Shortcut 執行 M0 已逐項驗證的原生操作。
5. 若官方 `x-callback-url` 回傳能可靠把結果交回 PWA，結果包括 operationId、result/status、read-back snapshot；若不可靠，採用 M0 實測確認的人工返回/複製貼上流程，或在 M0 gate 宣告雙向交換不成立。
6. PWA 驗證回傳 schema、operationId、預期 revision，存檔後再以查詢結果 reconcile。

## Apple 官方文件已確認的邊界（非實機結論）

- Shortcuts 官方文件提供 URL scheme 以名稱啟動已儲存捷徑並傳入文字輸入，也描述 x-callback-url 的成功／取消／錯誤回跳；成功時可附帶文字 `result`。這只證明通用捷徑啟動與 callback 能力，不證明 Clock 鬧鐘 CRUD action 存在、可在 Safari/PWA 運作或鎖屏可用。
- Apple 文件描述部分 personal automation 可設定 `Allow Running When Locked`，並註明個別 action 可能仍需允許自動執行。這不等於每個 Clock action 可鎖屏執行，更不等於管理鬧鐘成功。
- 來源：Apple Shortcuts User Guide：`https://support.apple.com/guide/shortcuts/run-a-shortcut-from-a-url-apd624386f42/ios`、`https://support.apple.com/guide/shortcuts/use-x-callback-url-apdcd7f20a6f/ios`、`https://support.apple.com/guide/shortcuts/add-automations-apdfbdbd7123/ios`。M0 必須再查 action 文件並以 iPhone 真機逐項驗證。

## 草擬 JSON（僅資料契約範例）

```json
{
  "protocol": "strawalarm-shortcuts-draft",
  "version": 0,
  "operationId": "<random-unique-id>",
  "action": "<M0-verified-action-only>",
  "issuedAt": "<ISO-8601>",
  "expectedRevision": 0,
  "alarm": {
    "localId": "<uuid>",
    "ownershipToken": "<opaque-token>",
    "time": "07:30",
    "weekdays": [1, 2, 3, 4, 5]
  }
}
```

```json
{
  "protocol": "strawalarm-shortcuts-draft",
  "version": 0,
  "operationId": "<same-id>",
  "status": "<success|failure|unknown>",
  "errorCode": "<stable-code-or-null>",
  "observed": null,
  "verifiedAt": "<ISO-8601>"
}
```

## 不變條件

- 同一 `operationId` 不能造成兩次副作用；重放回傳原結果。
- `success` 必須代表原生 state 已重新查詢並與意圖相符，不代表 Shortcut action 僅回傳無錯誤。
- 所有失敗、取消、權限／鎖屏拒絕與回呼遺失均保持 `unknown` 或明確錯誤，不作成功推定。
- 未知欄位、未知 action、非 StrawAlarm ownership、非唯一匹配一律 fail closed。
- 協議不得含 national ID、密碼、Cloud token 或伺服器祕密。

## M0 封鎖清單

CRUD action 名稱和能力、週期設定方式、Shortcut local file access、從鎖屏執行限制、x-callback 實際 result/錯誤內容、Safari/PWA 回跳、URL 編碼及 payload 長度均待官方文檔交叉確認及 iPhone 實測。不得根據其他 App 的私有 URL scheme 或猜測式資料庫存取繞過限制。

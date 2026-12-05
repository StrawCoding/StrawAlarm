# 開發指南

## 環境

- Node.js：版本見 [`.nvmrc`](../.nvmrc)。
- 依賴：以 `npm ci` 依 `package-lock.json` 安裝。不要在 PR 中無故更新 lockfile。
- 安裝政策：本專案未設定 `allowScripts`，也未設定 `ignore-scripts`，維持 npm 預設。詳見 [`INSTALL.md`](INSTALL.md)。

## 常用指令

| 指令 | 作用 | 來源 |
|---|---|---|
| `npm run dev` | Nuxt 開發伺服器 | `nuxt dev` |
| `npm run build` | 靜態輸出至 `.output/public` | `nuxt generate` |
| `npm run generate` | 同 `build` | `nuxt generate` |
| `npm run preview` | Nuxt 預覽 | `nuxt preview` |
| `npm run typecheck` | Nuxt／TypeScript 型別檢查 | `nuxt typecheck` |
| `bash scripts/secret-scan.sh` | 掃描工作樹與所有歷史 commit 的秘密與私有路徑 | 本 repository |
| `bash scripts/tests/secret-scan-selftest.sh` | 秘密掃描器的正向與負向自我測試 | 本 repository |

目前沒有 `npm test` 腳本。新增測試時，請同時在 `package.json` 增加對應腳本，並更新本文件與 CI。

## 目錄結構

```
app/                    Nuxt 應用程式（app.vue、樣式）
public/                 靜態資源（favicon、icon.svg、robots.txt）
docs/                   架構、里程碑、安裝、發佈與 Shortcuts 文件
scripts/                維運腳本（秘密掃描與其自我測試）
.github/                CI、發佈、預覽部署工作流程與模板
nuxt.config.ts          Nuxt、PWA 與 Workbox 設定
package.json            腳本與版本（version 欄位為發佈版本來源）
```

## 秘密掃描

`scripts/secret-scan.sh` 只使用 bash、git 與 grep，不需網路。掃描範圍：

- 工作樹中所有被 git 追蹤的檔案；
- `git rev-list --all` 列出的每一個 commit 的樹狀內容（包含已刪除的歷史內容）。

掃描項目（內容）：GitHub token（`gh[pousr]_`、`github_pat_`）、AWS access key、私鑰區塊（含 PGP）、Google API key 格式、長值的 `password=`／`secret=`／`token=` 指派、Bearer token、長度超過 20 字元的 `sig=`／`Signature=` 等簽名網址參數、RFC1918 私有位址與 RFC 2544 基準測試網段的 IPv4 位址，以及本機絕對路徑（外接或掛載磁碟上的資料目錄、系統管理者家目錄與一般使用者家目錄）。

掃描項目（檔名）：私鑰與 keystore 檔（`.p12`、`.pfx`、`.p8`、`.pem`、`.key`、`.jks`、`.keystore`、`.mobileprovision`）、SSH 私鑰檔（`id_rsa` 等）、`.env` 檔（`.env.example` 除外）。

二進位檔以 `git grep -a` 掃描，不會被靜默略過；工作樹同時掃描未追蹤且未被忽略的檔案。

**限制（誠實說明）：** 本掃描器是模式比對，不保證找出所有秘密。已知的漏報範圍包括：未加引號且含空白之後的值、未加引號且含 `!`、`#`、`$` 等符號的值，以及不符合上列前綴的任意格式 token。發現漏報時應補上規則與正向 fixture，而不是放寬其他規則。

結果只印出規則名稱與位置，不印出命中的內容。退出碼：`0` 乾淨、`1` 有命中、`2` 掃描器本身錯誤（fail closed）。

掃描命中時：

1. 立即停止推送。
2. 假定該秘密已外洩，依 [`SECURITY.md`](../SECURITY.md) 撤銷與輪替。
3. 自歷史移除屬於需核准的操作，不得由單獨 PR 擅自強推。

自我測試會在暫存 repository 中為每一條規則建立正向案例（期望 exit 1 並回報對應 rule id），另有只存在於歷史的命中、二進位檔命中、負向案例（乾淨倉庫、短值、`.env.example`），以及一個壞掉的 ref（期望 exit 2，確認掃描器失敗時不會假裝通過）。假秘密在執行期由字串拼接或 `printf` 產生，因此測試檔本身不含秘密樣式或私有位址的字面值。

## 持續整合（CI）

詳見 `.github/workflows/ci.yml`。

| Job | 內容 |
|---|---|
| `typecheck` | Node 版本取自 `.nvmrc`；`npm ci`；`npm run typecheck` |
| `build` | 需要 `typecheck`；`npm run build`；上傳 `.output/public` 為產物 |
| `secret-scan` | 完整 clone（`fetch-depth: 0`）；先跑自我測試，再掃描工作樹與全部歷史；無網路 |
| `pwa-smoke` | 需要 `build`；若沒有 `tests/` 目錄，會以通知訊息明確略過；若有 `tests/` 但尚未設定執行器則失敗 |

觸發條件：`push` 與 `pull_request`，分支為 `main` 與 `wt/**`。權限預設為 `contents: read`。

## 測試與驗收

- 每次改動都要執行與改動相關的檢查；至少包含 `npm run typecheck`、`npm run build`、秘密掃描與其自我測試。
- UI 改動需要 Playwright 或可重現的瀏覽器驗證（Playwright 已列於 devDependencies，但尚未設定測試套件）。
- 「測試通過」不等於里程碑 Gate PASS。Gate 規則見 [`MILESTONES.md`](MILESTONES.md)。
- iPhone 響鈴與 Shortcuts 行為**只能**以真機證據驗收；模擬器、瀏覽器自動化或單元測試不得冒充真機證據。

## 工作流程與分支

- 基線分支：`main`。
- 功能或里程碑工作使用獨立分支（例如 `wt/<topic>`），不要直接修改他人的工作樹。
- 合併前依 [`CONTRIBUTING.md`](../CONTRIBUTING.md) 的檢查清單與 PR 模板確認。

# 給 Claude｜月映潮汐・正面展信定稿

大正已確認這一版。請接到秘書的「諮詢重點」輸出流程，沿用既有權限、資料來源及交付方式。此提交只提供版型和產生器，尚未修改秘書或正式網站。

## 先看定稿

在 `goatziwei-destiny/dazhen-site` 的 `mingshu-drafts` 分支開啟 [tide-final](./tide-final/)。下載 [index.html](./tide-final/index.html) 後用瀏覽器開啟，等瓶子漂近，按「收下瓶中信」。這是一份約 56 MB 的離線單檔，含虛構諮詢、圖、字型和動畫。GitHub 檔案預覽可能只顯示下載按鈕。

- 開場採無紅繩的水彩瓶中信。保留海面倒影、軟木塞與空瓶回到海面。紙卷保持抽出時的斜度，從面向讀者的紙邊由上往下攤開，攤平才轉正。請保留這份 HTML 的動畫、時間與圖層順序。
- 首頁標題固定「諮詢重點」，姓名在頁首。保留辰宇落雁手寫字、星形分隔線、目錄、落款、重播以及直接閱讀。字型授權在 [OFL.txt](./tide-final/OFL.txt)。
- 窄螢幕採單頁疊紙、左右滑動。桌機採雙頁翻書。沿用畫面尺寸判斷和字型載入後的自動分頁。舊版翻書開場及解繩草稿僅供追溯。

## 秘書如何產生客戶檔

把 `tide-final/index.html` 和 [render.cjs](./tide-final/render.cjs) 放在同一個私有工作目錄。用 Node.js 18 以上即可，不需要安裝套件或動畫工具。從 [example.json](./tide-final/example.json) 確認欄位。在 tide-final 目錄可執行下列虛構資料測試，輸出會放到系統暫存目錄。

```powershell
node render.cjs example.json "$env:TEMP\tide-demo.html"
```

秘書若已使用 Node.js，可直接匯入產生器。

```js
const { render } = require('./tide-final/render.cjs');
const html = render(letter);
```

將回傳字串以 UTF-8 存為個案專屬的 HTML。命令列用法為 `node render.cjs input.json output.html`，會拒絕覆寫既有檔。不要直接替換整頁字串。產生器只替換資料區，保留動畫與閱讀介面。

| 欄位 | 秘書填入內容 |
| --- | --- |
| name | 頁首顯示名，最多 16 字 |
| date、lunar | 國曆 YYYY.MM.DD 與農曆手寫文字。兩者由秘書核對後提供，範例日期僅示意，程式不換算農曆 |
| intro | 開場文字，不重複「你好」 |
| sections | 非空陣列。每章有 title 和非空 blocks，章號自動產生 |
| blocks | 每項都有 type、text。item 是摘要，question 是提問，paragraph 是一般段落，year 是以全形冒號分隔的年度重點 |
| closing、motto | 落款寄語與末尾短句，最多 90、42 字。署名「大正」由版型提供 |

只傳純文字。長文分成多個 paragraph，每段最多 30,000 字元，可跨頁。章名最多 24 字，item、question、year 每項最多 90 字。長提問用短標題帶出，完整原文放在下一段 paragraph，請勿截斷。遇到欄位錯誤先回報，避免送出半成品。

## 交付前檢查

1. 先用虛構資料跑一次。確認手機與電腦都能開場、跳過、查看目錄、翻頁和定位落款。
2. 以個案實際內容檢查首尾、長段落接續、提問順序、日期與顯示名。極小螢幕及較長標題需另看排版。
3. HTML 內含全部文字，沒有存取控制。真實輸入、輸出與截圖留在私有環境。沿用秘書的授權交付機制，確認附件大小限制和收件者身分。公開分支只留虛構範例。
4. 這次只交接到 `drafts/mingshu/`。不開 PR、不合併 main、不部署。若後續提交草稿，保留 `[skip ci] [skip netlify]`。


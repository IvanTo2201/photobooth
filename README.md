# 校園活動相片亭 iPad Photo Booth

專為 iPad 前置鏡頭設計的純靜態網頁相片亭（支援 GitHub Pages 部署，並可於 Google Sites 連結使用）。

## 核心功能與使用流程

1. **步驟 1 — 操作員事前設定畫面（Setting）**：
   - 開啟網頁後先進入設定介面：可選擇本次活動套用的前景圖案（或從 iPad 上載透明 PNG）、設定圖案對齊方式（預設**從左下角對齊且保持原比例**，適合非 `4:3` 圖案）、相片比例、倒數秒數及 Google Apps Script 網址。
   - 按下「**完成設定，進入全螢幕拍照區**」後即鎖定為簡潔的全螢幕拍照介面。
2. **步驟 2 — 全螢幕拍照區（Kiosk 模式）**：
   - 隱藏所有圖案選擇列與設定選單，僅保留實時鏡頭＋前景圖案預覽及快門按鈕（右上角保留低透明度 `⚙️` 與 `🖼️` 供操作員需要時返回設定或補開記錄）。
   - 支援 iPad 前置鏡頭（`playsinline`、`facingMode: "user"`），預覽時鏡頭畫面可鏡像翻轉，但**前方圖案及文字永遠保持正向**。
3. **拍照後自動上載並彈出 QR Code**：
   - 預設拍照倒數完成後自動將相片儲存至指定的 Google Drive 資料夾（活動相簿），並自動彈出專屬 QR Code 與縮圖。
   - 參加者掃描後可開啟 `download.html` 預覽相片並一鍵下載／長按存入 iPhone「相片」；之後下一位參加者只需點擊「**📸 下一位：按此拍照繼續**」即可回到全螢幕拍照畫面繼續拍攝。

> **技術說明：為何採用 Google Drive 資料夾而非 Google Photos API？**
> 自 2025 年 3 月 31 日起，Google Photos Library API 已停用公開分享相簿（`albums:share` 回傳 403）及唯讀全相簿權限，且不支援瀏覽器直接跨域（CORS）上載，亦不提供單張相片的永久公開下載連結。改用 **Google Drive 資料夾 + Apps Script Web App** 可完全免伺服器運作、即時生成**單張相片專屬下載 QR Code**（兼顧私隱，參加者不會看到其他人相片），同時方便老師在 Google Drive 集中管理及批量匯出相片。

---

## 部署教學（約 10 分鐘完成）

### 第一步：建立 Google Drive 活動資料夾與 Apps Script 上載端點

1. 在 Google Drive 建立一個新資料夾（例如 `2026_OpenDay_Photos`）。
   - 打開該資料夾，複製瀏覽器網址列 `folders/` 後面的 **資料夾 ID**。
   - *提示：若使用學校 Google Workspace 帳號，請確認管理員允許「知道連結的任何人均可檢視」的外部共用設定；如受限，建議改用活動專用私人 Gmail 帳號。*
2. 前往 [Google Apps Script](https://script.google.com/) 建立新專案。
3. 將本專案 `gas/Code.gs` 的全部內容貼上取代預設程式碼，並把 `FOLDER_ID` 改為你的資料夾 ID（如有需要可填寫 `UPLOAD_SECRET` 密碼）。
4. 點選右上角 **「部署 (Deploy)」→「新增部署作業 (New deployment)」**：
   - 類型選擇：**網頁應用程式 (Web app)**
   - 執行身分：**我 (Me)**
   - 誰可以存取：**任何人 (Anyone)**
5. 完成授權後，複製產生的 **Web app URL**（以 `/exec` 結尾）。

### 第二步：放入你的自訂圖案並部署至 GitHub Pages

1. 準備透明背景的 **PNG** 圖案（建議尺寸 `1600×1200` 對應 `4:3`，或 `1200×1600` 對應 `3:4`），放到 `overlays/` 資料夾。
2. 編輯 `config.js`：
   - 將剛剛複製的 Apps Script 網址填入 `gasWebAppUrl`（也可之後在網頁「⚙️ 設定」輸入）。
   - 在 `overlays` 陣列加入你的 PNG 圖案路徑與名稱。
3. 將整個資料夾推送到 GitHub Repository，並在 **Settings → Pages** 啟用 GitHub Pages（選擇 `main` branch / root）。
4. 在 iPad Safari 開啟產生的 `https://<你的帳號>.github.io/<repo>/` 網址，亦可點選 Safari 分享鍵 →「加入主畫面」以全螢幕模式執行！

### 第三步：如何配合 Google Sites 使用？

> **重要提醒：** 由於現代瀏覽器（包括 iPadOS Safari）會封鎖 Google Sites 內嵌 `<iframe>` 的相機權限（`getUserMedia` 會出現 `NotAllowedError`），**請勿直接用「嵌入程式碼」在 Google Sites 頁面內開啟相機**。

正確做法：
1. 將本網頁部署於 **GitHub Pages**（必須為 `https://`）。
2. 在 Google Sites 活動頁面加入一個按鈕（例如「📸 開啟活動相片亭」），連結至你的 GitHub Pages 網址，並設定為「在新分頁中開啟」。
3. 若想讓參加者自行瀏覽活動成果，可以在 Google Sites 頁面嵌入該 Google Drive 活動資料夾（僅作相片牆展示）。

// 系統設定檔：可直接在此填寫部署後的 Google Apps Script Web App URL 與預設圖案清單
// 亦可直接在網頁右上角「設定」介面輸入並儲存在 iPad 瀏覽器中（localStorage）

window.PHOTOBOOTH_CONFIG = {
  // 頁面標題（顯示於頂部及下載頁）
  appTitle: "校園活動相片亭 Photo Booth",

  // Google Apps Script Web App 部署網址（以 /exec 結尾）
  // 留空時仍可離線拍照及本機儲存，填寫後即可自動上載至 Google Drive 相簿並生成 QR Code
  gasWebAppUrl: "https://script.google.com/macros/s/AKfycbwdI9_MoZv29nZB7yPAHb9wyqFUGXu0K2R_eiSkQadJZAJOCnHlJxz6kcD7yImWt7m9/exec",

  // 選填：簡易安全密碼（須與 Code.gs 內的 UPLOAD_SECRET 一致，防止他人濫用上載）
  uploadSecret: "",

  // 預設圖案對齊方式：
  // "bottom-left"       -> 保持圖案原本比例，並從左下角對齊（推薦：適合非 4:3 圖案）
  // "cover-bottom-left" -> 保持比例填滿相框，從左下角對齊並裁切多餘邊緣
  // "contain"           -> 保持比例置中顯示
  // "fill"              -> 強制拉齊至整個相框（僅適合與相片同比例的圖案）
  overlayFit: "bottom-left",

  // 是否在拍照後自動上載並彈出 QR Code（預設開啟）
  autoUpload: true,

  // 上載後 QR Code 連結模式：
  // "download_page" -> 連至本專案的 download.html（最適合手機掃描後顯示圖片＋長按存相）
  // "drive_direct"  -> 直接連至 Google Drive 下載網址
  // "drive_view"    -> 連至 Google Drive 預覽頁
  qrLinkMode: "download_page",

  // 預設圖案清單（建議使用透明背景 PNG / WebP）
  // 如需新增或更換圖案，請將檔案放入 overlays/ 資料夾並更新下方清單
  overlays: [
    {
      id: "school-overlay-1",
      name: "校園活動圖案",
      src: "overlays/Gemini_Generated_Image_istkmgistkmgistk.webp"
    }
  ]
};

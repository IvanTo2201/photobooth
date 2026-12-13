/**
 * 校園活動相片亭 - Google Apps Script 後端上載程式
 * 功用：接收網頁端傳送的相片（Base64），儲存至指定的 Google Drive 資料夾（活動相簿），
 *      設定為「知道連結的任何人均可檢視」，並回傳檔案 ID 及下載連結以供前端生成 QR Code。
 *
 * 部署步驟：
 * 1. 前往 https://script.google.com/ 建立新專案，貼上此程式碼並儲存。
 * 2. 修改下方 FOLDER_ID 為你的 Google Drive 資料夾 ID（網址列 folders/ 後面的字串）。
 * 3. （選填）設定 UPLOAD_SECRET 密碼，並在網頁的 config.js 或「設定」填入相同密碼。
 * 4. 點選右上角「部署 (Deploy)」>「新增部署作業 (New deployment)」。
 * 5. 類型選擇「網頁應用程式 (Web app)」。
 * 6. 「執行身分 (Execute as)」選「我 (Me)」。
 * 7. 「誰可以存取 (Who has access)」選「任何人 (Anyone)」。
 * 8. 授權存取 Google Drive 後，複製產生的 Web App URL（以 /exec 結尾），貼到網頁「設定」或 config.js。
 */

// === 請修改以下設定 ===
var FOLDER_ID = "YOUR_GOOGLE_DRIVE_FOLDER_ID"; // 例如 "1AbCDefGhIjKlMnOpQrStUvWxYz"
var UPLOAD_SECRET = ""; // 選填：簡易安全密碼（留空表示不限制）

function doGet(e) {
  return ContentService.createTextOutput(
    JSON.stringify({
      status: "ok",
      message: "Photo Booth Upload API is running."
    })
  ).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      throw new Error("未收到上載資料");
    }

    var data = JSON.parse(e.postData.contents);

    if (UPLOAD_SECRET && data.secret !== UPLOAD_SECRET) {
      return jsonResponse({
        status: "error",
        message: "驗證密碼不正確（Unauthorized）"
      });
    }

    if (!data.image) {
      throw new Error("缺少圖片內容");
    }

    var parts = data.image.split(",");
    var base64Data = parts.length > 1 ? parts[1] : parts[0];
    var mimeType = data.mimeType || "image/jpeg";
    var filename = data.filename || ("Photo_" + new Date().getTime() + ".jpg");

    var decoded = Utilities.base64Decode(base64Data);
    var blob = Utilities.newBlob(decoded, mimeType, filename);

    var folder = (FOLDER_ID && FOLDER_ID !== "YOUR_GOOGLE_DRIVE_FOLDER_ID")
      ? DriveApp.getFolderById(FOLDER_ID)
      : DriveApp.getRootFolder();

    var file = folder.createFile(blob);

    // 允許掃描 QR Code 的學生／家長無需登入即可預覽及下載自己的相片
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

    var fileId = file.getId();

    return jsonResponse({
      status: "success",
      fileId: fileId,
      viewUrl: file.getUrl(),
      downloadUrl: "https://drive.google.com/uc?export=download&id=" + fileId,
      directImageUrl: "https://lh3.googleusercontent.com/d/" + fileId
    });
  } catch (err) {
    return jsonResponse({
      status: "error",
      message: err.toString()
    });
  }
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

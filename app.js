(() => {
  "use strict";

  const STORAGE_KEY_SETTINGS = "ipad_photobooth_settings_v1";
  const STORAGE_KEY_CUSTOM_OVERLAYS = "ipad_photobooth_custom_overlays_v1";

  const defaultConfig = window.PHOTOBOOTH_CONFIG || {};

  // State
  const state = {
    mode: "setup", // "setup" | "booth"
    facingMode: "user", // "user" (iPad front) | "environment" (rear)
    mirrorOutput: true,
    countdownSec: 3, // 0, 3, 5
    ratio: "4:3", // "4:3", "3:4", "1:1", "16:9"
    overlayFit: defaultConfig.overlayFit || "bottom-left",
    autoUpload: typeof defaultConfig.autoUpload === "boolean" ? defaultConfig.autoUpload : true,
    qrLinkMode: defaultConfig.qrLinkMode || "download_page",
    gasWebAppUrl: defaultConfig.gasWebAppUrl || "",
    uploadSecret: defaultConfig.uploadSecret || "",
    appTitle: defaultConfig.appTitle || "校園活動相片亭 Photo Booth",
    selectedOverlayId: (defaultConfig.overlays && defaultConfig.overlays[0] && defaultConfig.overlays[0].id) || "",
    customOverlays: [],
    stream: null,
    isCountingDown: false,
    isUploading: false,
    lastDataUrl: "",
    sessionHistory: []
  };

  // DOM refs
  const el = {
    setupHeading: document.getElementById("setupHeading"),
    cloudStatusPill: document.getElementById("cloudStatusPill"),
    setupHistoryBtn: document.getElementById("setupHistoryBtn"),
    boothHistoryBtn: document.getElementById("boothHistoryBtn"),
    backToSetupBtn: document.getElementById("backToSetupBtn"),
    enterBoothBtn: document.getElementById("enterBoothBtn"),
    resetSettingsBtn: document.getElementById("resetSettingsBtn"),
    // Setup inputs
    overlayStrip: document.getElementById("overlayStrip"),
    customOverlayInput: document.getElementById("customOverlayInput"),
    settingTitle: document.getElementById("settingTitle"),
    settingGasUrl: document.getElementById("settingGasUrl"),
    settingSecret: document.getElementById("settingSecret"),
    settingOverlayFit: document.getElementById("settingOverlayFit"),
    settingRatio: document.getElementById("settingRatio"),
    settingFacingMode: document.getElementById("settingFacingMode"),
    settingCountdown: document.getElementById("settingCountdown"),
    settingQrMode: document.getElementById("settingQrMode"),
    settingAutoUpload: document.getElementById("settingAutoUpload"),
    settingMirrorOutput: document.getElementById("settingMirrorOutput"),
    // Booth stage
    boothScreen: document.getElementById("boothScreen"),
    setupScreen: document.getElementById("setupScreen"),
    stageFrame: document.getElementById("stageFrame"),
    video: document.getElementById("cameraVideo"),
    overlayPreview: document.getElementById("overlayPreview"),
    countdownOverlay: document.getElementById("countdownOverlay"),
    countdownNumber: document.getElementById("countdownNumber"),
    flashOverlay: document.getElementById("flashOverlay"),
    cameraPlaceholder: document.getElementById("cameraPlaceholder"),
    cameraErrorMsg: document.getElementById("cameraErrorMsg"),
    startCameraBtn: document.getElementById("startCameraBtn"),
    shutterBtn: document.getElementById("shutterBtn"),
    captureCanvas: document.getElementById("captureCanvas"),
    // Review / Upload status modal
    reviewModal: document.getElementById("reviewModal"),
    reviewModalTitle: document.getElementById("reviewModalTitle"),
    closeReviewBtn: document.getElementById("closeReviewBtn"),
    capturedImagePreview: document.getElementById("capturedImagePreview"),
    uploadStatusBox: document.getElementById("uploadStatusBox"),
    uploadStatusText: document.getElementById("uploadStatusText"),
    reviewModalActions: document.getElementById("reviewModalActions"),
    retakeBtn: document.getElementById("retakeBtn"),
    localSaveBtn: document.getElementById("localSaveBtn"),
    uploadQrBtn: document.getElementById("uploadQrBtn"),
    // QR modal
    qrModal: document.getElementById("qrModal"),
    closeQrBtn: document.getElementById("closeQrBtn"),
    qrPhotoThumb: document.getElementById("qrPhotoThumb"),
    qrContainer: document.getElementById("qrContainer"),
    qrUrlInput: document.getElementById("qrUrlInput"),
    copyQrUrlBtn: document.getElementById("copyQrUrlBtn"),
    openQrUrlLink: document.getElementById("openQrUrlLink"),
    doneNextBtn: document.getElementById("doneNextBtn"),
    // History modal
    historyModal: document.getElementById("historyModal"),
    closeHistoryBtn: document.getElementById("closeHistoryBtn"),
    historyGrid: document.getElementById("historyGrid"),
    toast: document.getElementById("toast")
  };

  let toastTimer = null;
  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove("show"), 2600);
  }

  let audioCtx = null;
  function playTone(freq, duration = 0.08, type = "sine") {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      if (!audioCtx) audioCtx = new AudioContext();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (_) {
      // Ignore audio restrictions
    }
  }

  function loadPersistedState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY_SETTINGS) || "null");
      if (saved) {
        if (saved.appTitle) state.appTitle = saved.appTitle;
        if (typeof saved.gasWebAppUrl === "string") state.gasWebAppUrl = saved.gasWebAppUrl;
        if (typeof saved.uploadSecret === "string") state.uploadSecret = saved.uploadSecret;
        if (saved.overlayFit) state.overlayFit = saved.overlayFit;
        if (saved.qrLinkMode) state.qrLinkMode = saved.qrLinkMode;
        if (typeof saved.autoUpload === "boolean") state.autoUpload = saved.autoUpload;
        if (typeof saved.mirrorOutput === "boolean") state.mirrorOutput = saved.mirrorOutput;
        if (saved.ratio) state.ratio = saved.ratio;
        if (typeof saved.countdownSec === "number") state.countdownSec = saved.countdownSec;
        if (saved.facingMode) state.facingMode = saved.facingMode;
        if (saved.selectedOverlayId) state.selectedOverlayId = saved.selectedOverlayId;
      }
      const savedOverlays = JSON.parse(localStorage.getItem(STORAGE_KEY_CUSTOM_OVERLAYS) || "[]");
      if (Array.isArray(savedOverlays)) {
        state.customOverlays = savedOverlays;
      }
    } catch (e) {
      console.warn("Failed to load localStorage settings", e);
    }
  }

  function saveSettingsToStorage() {
    localStorage.setItem(
      STORAGE_KEY_SETTINGS,
      JSON.stringify({
        appTitle: state.appTitle,
        gasWebAppUrl: state.gasWebAppUrl,
        uploadSecret: state.uploadSecret,
        overlayFit: state.overlayFit,
        qrLinkMode: state.qrLinkMode,
        autoUpload: state.autoUpload,
        mirrorOutput: state.mirrorOutput,
        ratio: state.ratio,
        countdownSec: state.countdownSec,
        facingMode: state.facingMode,
        selectedOverlayId: state.selectedOverlayId
      })
    );
  }

  function populateSetupForm() {
    el.settingTitle.value = state.appTitle;
    el.settingGasUrl.value = state.gasWebAppUrl;
    el.settingSecret.value = state.uploadSecret;
    el.settingOverlayFit.value = state.overlayFit;
    el.settingRatio.value = state.ratio;
    el.settingFacingMode.value = state.facingMode;
    el.settingCountdown.value = String(state.countdownSec);
    el.settingQrMode.value = state.qrLinkMode;
    el.settingAutoUpload.checked = state.autoUpload;
    el.settingMirrorOutput.checked = state.mirrorOutput;
  }

  function readSetupFormIntoState() {
    state.appTitle = el.settingTitle.value.trim() || "校園活動相片亭 Photo Booth";
    state.gasWebAppUrl = el.settingGasUrl.value.trim();
    state.uploadSecret = el.settingSecret.value;
    state.overlayFit = el.settingOverlayFit.value;
    state.ratio = el.settingRatio.value;
    state.facingMode = el.settingFacingMode.value;
    state.countdownSec = Number(el.settingCountdown.value);
    state.qrLinkMode = el.settingQrMode.value;
    state.autoUpload = el.settingAutoUpload.checked;
    state.mirrorOutput = el.settingMirrorOutput.checked;
  }

  function getAllOverlays() {
    const builtIn = Array.isArray(defaultConfig.overlays)
      ? defaultConfig.overlays
      : [{ id: "none", name: "無圖案", src: "" }];
    return [...builtIn, ...state.customOverlays];
  }

  function getSelectedOverlay() {
    const all = getAllOverlays();
    return all.find((o) => o.id === state.selectedOverlayId) || all[0];
  }

  function syncUI() {
    el.setupHeading.textContent = state.appTitle;
    document.title = state.appTitle;

    const hasCloud = Boolean(state.gasWebAppUrl && state.gasWebAppUrl.trim().startsWith("https://"));
    el.cloudStatusPill.textContent = hasCloud ? "已連接 Google 雲端" : "未填雲端網址（僅本機模式）";
    el.cloudStatusPill.classList.toggle("offline", !hasCloud);

    // Stage ratio class
    el.stageFrame.classList.remove("ratio-4-3", "ratio-3-4", "ratio-1-1", "ratio-16-9");
    const ratioClass = {
      "4:3": "ratio-4-3",
      "3:4": "ratio-3-4",
      "1:1": "ratio-1-1",
      "16:9": "ratio-16-9"
    }[state.ratio] || "ratio-4-3";
    el.stageFrame.classList.add(ratioClass);

    // Mirror preview matches output mirror setting for front camera
    const shouldMirrorPreview = state.facingMode === "user" && state.mirrorOutput;
    el.video.classList.toggle("mirrored", shouldMirrorPreview);

    // Overlay preview
    const overlay = getSelectedOverlay();
    el.overlayPreview.classList.remove("fit-bottom-left", "fit-cover-bottom-left", "fit-fill", "fit-contain", "fit-cover");
    el.overlayPreview.classList.add(`fit-${state.overlayFit}`);
    if (overlay && overlay.src) {
      el.overlayPreview.src = overlay.src;
      el.overlayPreview.classList.remove("hidden");
    } else {
      el.overlayPreview.removeAttribute("src");
      el.overlayPreview.classList.add("hidden");
    }
  }

  function setScreenMode(mode) {
    state.mode = mode;
    const isBooth = mode === "booth";
    document.body.classList.toggle("mode-booth", isBooth);
    document.body.classList.toggle("mode-setup", !isBooth);
    el.boothScreen.setAttribute("aria-hidden", String(!isBooth));
    el.setupScreen.setAttribute("aria-hidden", String(isBooth));
  }

  function renderOverlayStrip() {
    const overlays = getAllOverlays();
    if (!overlays.some((o) => o.id === state.selectedOverlayId)) {
      state.selectedOverlayId = overlays[0]?.id || "none";
    }

    el.overlayStrip.innerHTML = "";

    overlays.forEach((item) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "overlay-chip" + (item.id === state.selectedOverlayId ? " active" : "");
      chip.onclick = () => {
        state.selectedOverlayId = item.id;
        saveSettingsToStorage();
        renderOverlayStrip();
        syncUI();
      };

      const thumb = document.createElement("div");
      thumb.className = "overlay-thumb";
      if (item.src) {
        const img = document.createElement("img");
        img.src = item.src;
        img.alt = item.name;
        thumb.appendChild(img);
      } else {
        thumb.textContent = "🚫";
      }

      const label = document.createElement("span");
      label.className = "overlay-label";
      label.textContent = item.name;

      chip.appendChild(thumb);
      chip.appendChild(label);

      if (item.isCustom) {
        const del = document.createElement("button");
        del.type = "button";
        del.className = "overlay-delete";
        del.textContent = "×";
        del.title = "刪除此自訂圖案";
        del.onclick = (ev) => {
          ev.stopPropagation();
          state.customOverlays = state.customOverlays.filter((c) => c.id !== item.id);
          localStorage.setItem(STORAGE_KEY_CUSTOM_OVERLAYS, JSON.stringify(state.customOverlays));
          if (state.selectedOverlayId === item.id) {
            state.selectedOverlayId = "none";
          }
          saveSettingsToStorage();
          renderOverlayStrip();
          syncUI();
          showToast("已移除自訂圖案");
        };
        chip.appendChild(del);
      }

      el.overlayStrip.appendChild(chip);
    });

    const addChip = document.createElement("button");
    addChip.type = "button";
    addChip.className = "overlay-chip";
    addChip.onclick = () => el.customOverlayInput.click();
    addChip.innerHTML = `
      <div class="overlay-thumb" style="font-size:1.4rem;color:#60a5fa;">＋</div>
      <span class="overlay-label">上載圖案</span>
    `;
    el.overlayStrip.appendChild(addChip);
  }

  el.customOverlayInput.addEventListener("change", (ev) => {
    const file = ev.target.files?.[0];
    ev.target.value = "";
    if (!file) return;

    if (file.size > 4 * 1024 * 1024) {
      showToast("圖案檔案過大，請壓縮至 4MB 以下");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const id = "custom-" + Date.now();
      const name = file.name.replace(/\.[^.]+$/, "").slice(0, 12) || "自訂圖案";
      const newOverlay = { id, name, src: reader.result, isCustom: true };
      state.customOverlays.push(newOverlay);
      try {
        localStorage.setItem(STORAGE_KEY_CUSTOM_OVERLAYS, JSON.stringify(state.customOverlays));
      } catch (e) {
        showToast("瀏覽器儲存空間不足，圖案僅於本次開啟有效");
      }
      state.selectedOverlayId = id;
      saveSettingsToStorage();
      renderOverlayStrip();
      syncUI();
      showToast(`已選擇「${name}」`);
    };
    reader.readAsDataURL(file);
  });

  async function startCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      el.cameraPlaceholder.classList.remove("hidden");
      el.cameraErrorMsg.textContent = "此瀏覽器或目前環境不支援相機存取（必須使用 HTTPS 或 localhost，且不可被 iframe 封鎖）。";
      return;
    }

    stopCamera();

    const constraints = {
      audio: false,
      video: {
        facingMode: { ideal: state.facingMode },
        width: { ideal: 1920 },
        height: { ideal: 1440 }
      }
    };

    try {
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      state.stream = stream;
      el.video.srcObject = stream;
      await el.video.play();
      el.cameraPlaceholder.classList.add("hidden");
      el.shutterBtn.disabled = false;
      syncUI();
    } catch (err) {
      console.error("Camera start error:", err);
      el.cameraPlaceholder.classList.remove("hidden");
      el.shutterBtn.disabled = true;
      if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
        el.cameraErrorMsg.textContent = "未能取得相機權限。請在 iPad「設定 > Safari > 相機」允許存取，並確保網址為 HTTPS。";
      } else {
        el.cameraErrorMsg.textContent = `無法啟動鏡頭 (${err.name || "Error"})，請點擊下方重試。`;
      }
    }
  }

  function stopCamera() {
    if (state.stream) {
      state.stream.getTracks().forEach((t) => t.stop());
      state.stream = null;
    }
  }

  function getOutputSize() {
    switch (state.ratio) {
      case "3:4": return { w: 1200, h: 1600 };
      case "1:1": return { w: 1200, h: 1200 };
      case "16:9": return { w: 1920, h: 1080 };
      case "4:3":
      default:
        return { w: 1600, h: 1200 };
    }
  }

  // Compute CSS object-fit: cover source crop rect aligned at bottom-left (or center)
  function computeCoverCrop(srcW, srcH, dstW, dstH, align = "center", mirrorAnchor = false) {
    const srcRatio = srcW / srcH;
    const dstRatio = dstW / dstH;
    let sw = srcW;
    let sh = srcH;
    let sx = 0;
    let sy = 0;
    if (srcRatio > dstRatio) {
      sw = srcH * dstRatio;
      if (align === "bottom-left") {
        sx = mirrorAnchor ? (srcW - sw) : 0;
      } else {
        sx = (srcW - sw) / 2;
      }
    } else {
      sh = srcW / dstRatio;
      if (align === "bottom-left") {
        sy = srcH - sh;
      } else {
        sy = (srcH - sh) / 2;
      }
    }
    return { sx, sy, sw, sh };
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = (e) => reject(e);
      img.src = src;
    });
  }

  async function captureCompositePhoto() {
    const vw = el.video.videoWidth;
    const vh = el.video.videoHeight;
    if (!vw || !vh) {
      showToast("相機尚未就緒，請稍候");
      return null;
    }

    const { w: outW, h: outH } = getOutputSize();
    const canvas = el.captureCanvas;
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d");

    // 1. Draw camera frame aligned from bottom-left matching CSS object-fit: cover
    const shouldMirror = state.facingMode === "user" && state.mirrorOutput;
    const { sx, sy, sw, sh } = computeCoverCrop(vw, vh, outW, outH, "bottom-left", shouldMirror);

    ctx.save();
    if (shouldMirror) {
      ctx.translate(outW, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(el.video, sx, sy, sw, sh, 0, 0, outW, outH);
    ctx.restore();

    // 2. Draw overlay graphic on top (NEVER mirrored so text/logos stay readable)
    const overlay = getSelectedOverlay();
    if (overlay && overlay.src) {
      try {
        const img = await loadImage(overlay.src);
        const iw = img.naturalWidth || outW;
        const ih = img.naturalHeight || outH;

        if (state.overlayFit === "bottom-left") {
          const scale = Math.min(outW / iw, outH / ih);
          const dw = iw * scale;
          const dh = ih * scale;
          ctx.drawImage(img, 0, outH - dh, dw, dh);
        } else if (state.overlayFit === "cover-bottom-left") {
          const crop = computeCoverCrop(iw, ih, outW, outH, "bottom-left", false);
          ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, outW, outH);
        } else if (state.overlayFit === "fill") {
          ctx.drawImage(img, 0, 0, outW, outH);
        } else if (state.overlayFit === "contain") {
          const scale = Math.min(outW / iw, outH / ih);
          const dw = iw * scale;
          const dh = ih * scale;
          const dx = (outW - dw) / 2;
          const dy = (outH - dh) / 2;
          ctx.drawImage(img, dx, dy, dw, dh);
        } else {
          const crop = computeCoverCrop(iw, ih, outW, outH, "center", false);
          ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, outW, outH);
        }
      } catch (err) {
        console.error("Failed to draw overlay onto canvas:", err);
        showToast("疊加圖案載入失敗，已僅儲存相片");
      }
    }

    return canvas.toDataURL("image/jpeg", 0.9);
  }

  function triggerFlash() {
    el.flashOverlay.classList.remove("flash");
    void el.flashOverlay.offsetWidth;
    el.flashOverlay.classList.add("flash");
  }

  function setReviewModalState(mode, errorMessage = "") {
    if (mode === "uploading") {
      el.reviewModalTitle.textContent = "☁️ 正在上載相片...";
      el.uploadStatusBox.classList.add("active");
      el.uploadStatusText.textContent = "正在儲存至 Google 相簿資料夾並生成 QR Code，請稍候...";
      el.reviewModalActions.style.display = "none";
      el.closeReviewBtn.style.visibility = "hidden";
    } else if (mode === "error") {
      el.reviewModalTitle.textContent = "⚠️ 上載未成功";
      el.uploadStatusBox.classList.remove("active");
      el.reviewModalActions.style.display = "flex";
      el.closeReviewBtn.style.visibility = "visible";
      el.uploadQrBtn.textContent = "🔄 重試上載";
      el.retakeBtn.textContent = "📸 放棄並繼續拍照";
      if (errorMessage) showToast(errorMessage);
    } else {
      el.reviewModalTitle.textContent = "✨ 相片預覽";
      el.uploadStatusBox.classList.remove("active");
      el.reviewModalActions.style.display = "flex";
      el.closeReviewBtn.style.visibility = "visible";
      el.uploadQrBtn.textContent = "☁️ 上載並生成 QR Code";
      el.retakeBtn.textContent = "↩️ 重拍";
    }
    el.reviewModal.classList.add("open");
  }

  async function runShutterSequence() {
    if (state.isCountingDown || state.isUploading) return;
    if (!state.stream) {
      await startCamera();
      return;
    }

    state.isCountingDown = true;
    el.shutterBtn.disabled = true;

    if (state.countdownSec > 0) {
      el.countdownOverlay.classList.add("active");
      for (let sec = state.countdownSec; sec >= 1; sec--) {
        el.countdownNumber.textContent = String(sec);
        el.countdownNumber.style.animation = "none";
        void el.countdownNumber.offsetWidth;
        el.countdownNumber.style.animation = "";
        playTone(660, 0.08);
        await new Promise((r) => setTimeout(r, 1000));
      }
      el.countdownOverlay.classList.remove("active");
    }

    playTone(1046, 0.12, "triangle");
    triggerFlash();

    const dataUrl = await captureCompositePhoto();
    state.isCountingDown = false;
    el.shutterBtn.disabled = false;

    if (!dataUrl) return;
    state.lastDataUrl = dataUrl;
    el.capturedImagePreview.src = dataUrl;

    if (state.autoUpload && state.gasWebAppUrl) {
      setReviewModalState("uploading");
      await uploadCurrentPhoto();
    } else {
      setReviewModalState("manual");
      if (state.autoUpload && !state.gasWebAppUrl) {
        showToast("尚未填入 Google Apps Script 網址，已改為本機預覽");
      }
    }
  }

  let qrLibPromise = null;
  function ensureQrLibrary() {
    if (window.QRCode) return Promise.resolve(true);
    if (qrLibPromise) return qrLibPromise;

    const urls = [
      "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js",
      "https://cdn.jsdelivr.net/npm/qrcodejs@1.0.0/qrcode.min.js"
    ];

    qrLibPromise = (async () => {
      for (const src of urls) {
        try {
          await new Promise((resolve, reject) => {
            const s = document.createElement("script");
            s.src = src;
            s.async = true;
            s.onload = resolve;
            s.onerror = reject;
            document.head.appendChild(s);
          });
          if (window.QRCode) return true;
        } catch (_) {
          // Try next CDN
        }
      }
      return false;
    })();
    return qrLibPromise;
  }

  function buildShareUrl(uploadResult) {
    const fileId = uploadResult.fileId;
    if (state.qrLinkMode === "drive_direct" && uploadResult.downloadUrl) {
      return uploadResult.downloadUrl;
    }
    if (state.qrLinkMode === "drive_view" && uploadResult.viewUrl) {
      return uploadResult.viewUrl;
    }
    const base = new URL("download.html", window.location.href);
    base.searchParams.set("id", fileId);
    if (state.appTitle) {
      base.searchParams.set("title", state.appTitle);
    }
    return base.toString();
  }

  async function showQrModal(targetUrl, photoThumbUrl) {
    el.qrPhotoThumb.src = photoThumbUrl || state.lastDataUrl;
    el.qrUrlInput.value = targetUrl;
    el.openQrUrlLink.href = targetUrl;
    el.qrContainer.innerHTML = `<span style="color:#334155;">正在生成 QR Code...</span>`;
    el.qrModal.classList.add("open");

    const loaded = await ensureQrLibrary();
    el.qrContainer.innerHTML = "";
    if (loaded && window.QRCode) {
      new window.QRCode(el.qrContainer, {
        text: targetUrl,
        width: 220,
        height: 220,
        colorDark: "#0f172a",
        colorLight: "#ffffff",
        correctLevel: window.QRCode.CorrectLevel.M
      });
    } else {
      const img = document.createElement("img");
      img.width = 220;
      img.height = 220;
      img.alt = "下載 QR Code";
      img.src = `https://quickchart.io/qr?size=220&margin=2&text=${encodeURIComponent(targetUrl)}`;
      el.qrContainer.appendChild(img);
    }
  }

  async function uploadCurrentPhoto() {
    if (!state.lastDataUrl) return;

    const url = (state.gasWebAppUrl || "").trim();
    if (!url) {
      setReviewModalState("manual");
      showToast("請先在設定頁填入 Google Apps Script 網址");
      return;
    }

    state.isUploading = true;
    setReviewModalState("uploading");

    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const filename = `Photo_${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}.jpg`;

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          image: state.lastDataUrl,
          filename,
          mimeType: "image/jpeg",
          secret: state.uploadSecret || ""
        }),
        redirect: "follow"
      });

      const text = await response.text();
      let result;
      try {
        result = JSON.parse(text);
      } catch (_) {
        throw new Error("伺服器回傳非 JSON 格式，請確認 Apps Script 已部署為「任何人」可存取。");
      }

      if (result.status !== "success" || !result.fileId) {
        throw new Error(result.message || "上載失敗");
      }

      const shareUrl = buildShareUrl(result);
      state.sessionHistory.unshift({
        thumb: state.lastDataUrl,
        shareUrl,
        time: `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
      });
      if (state.sessionHistory.length > 30) state.sessionHistory.pop();

      el.reviewModal.classList.remove("open");
      await showQrModal(shareUrl, state.lastDataUrl);
    } catch (err) {
      console.error("Upload failed:", err);
      setReviewModalState("error", "上載失敗：" + err.message);
    } finally {
      state.isUploading = false;
    }
  }

  function downloadLocally() {
    if (!state.lastDataUrl) return;
    const a = document.createElement("a");
    a.href = state.lastDataUrl;
    a.download = `photobooth_${Date.now()}.jpg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast("已儲存相片至裝置");
  }

  function renderHistory() {
    el.historyGrid.innerHTML = "";
    if (state.sessionHistory.length === 0) {
      el.historyGrid.innerHTML = `<p style="color:var(--text-muted);grid-column:1/-1;text-align:center;">暫未有已上載的相片記錄</p>`;
      return;
    }
    state.sessionHistory.forEach((item) => {
      const card = document.createElement("div");
      card.className = "history-item";
      card.innerHTML = `
        <img src="${item.thumb}" alt="History photo" />
        <div class="history-meta">
          <span>${item.time}</span>
          <span>顯示 QR ▸</span>
        </div>
      `;
      card.onclick = () => {
        el.historyModal.classList.remove("open");
        showQrModal(item.shareUrl, item.thumb);
      };
      el.historyGrid.appendChild(card);
    });
  }

  async function enterBoothMode() {
    readSetupFormIntoState();
    saveSettingsToStorage();
    syncUI();
    setScreenMode("booth");

    try {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
    } catch (_) {
      // Ignore fullscreen denial
    }

    await startCamera();
  }

  async function returnToSetupMode() {
    stopCamera();
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch (_) {
      // Ignore
    }
    populateSetupForm();
    renderOverlayStrip();
    syncUI();
    setScreenMode("setup");
  }

  // Event listeners
  el.enterBoothBtn.addEventListener("click", enterBoothMode);
  el.backToSetupBtn.addEventListener("click", returnToSetupMode);
  el.startCameraBtn.addEventListener("click", startCamera);
  el.shutterBtn.addEventListener("click", runShutterSequence);

  [
    el.settingTitle,
    el.settingGasUrl,
    el.settingSecret,
    el.settingOverlayFit,
    el.settingRatio,
    el.settingFacingMode,
    el.settingCountdown,
    el.settingQrMode,
    el.settingAutoUpload,
    el.settingMirrorOutput
  ].forEach((input) => {
    input.addEventListener("change", () => {
      readSetupFormIntoState();
      saveSettingsToStorage();
      syncUI();
    });
  });

  el.resetSettingsBtn.addEventListener("click", () => {
    if (!confirm("確定要重設設定並恢復預設值嗎？")) return;
    localStorage.removeItem(STORAGE_KEY_SETTINGS);
    window.location.reload();
  });

  // Review / error modal buttons
  el.closeReviewBtn.addEventListener("click", () => el.reviewModal.classList.remove("open"));
  el.retakeBtn.addEventListener("click", () => el.reviewModal.classList.remove("open"));
  el.localSaveBtn.addEventListener("click", downloadLocally);
  el.uploadQrBtn.addEventListener("click", uploadCurrentPhoto);

  // QR modal buttons -> Next guest continues with one tap
  function closeQrAndContinue() {
    el.qrModal.classList.remove("open");
  }
  el.closeQrBtn.addEventListener("click", closeQrAndContinue);
  el.doneNextBtn.addEventListener("click", closeQrAndContinue);
  el.copyQrUrlBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(el.qrUrlInput.value);
      showToast("已複製下載連結");
    } catch (_) {
      el.qrUrlInput.select();
      document.execCommand("copy");
      showToast("已複製下載連結");
    }
  });

  // History modal
  function openHistory() {
    renderHistory();
    el.historyModal.classList.add("open");
  }
  el.setupHistoryBtn.addEventListener("click", openHistory);
  el.boothHistoryBtn.addEventListener("click", openHistory);
  el.closeHistoryBtn.addEventListener("click", () => el.historyModal.classList.remove("open"));

  // Init -> Always start at Step 1 (Setting Screen)
  loadPersistedState();
  populateSetupForm();
  renderOverlayStrip();
  syncUI();
  setScreenMode("setup");
})();

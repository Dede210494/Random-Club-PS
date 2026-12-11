import {
  FaceDetector,
  FilesetResolver
} from "@mediapipe/tasks-vision";

(() => {
  "use strict";

  const video = document.getElementById("cameraVideo");
  const preview = document.getElementById("cameraPreview");
  const placeholder = document.getElementById("cameraPlaceholder");
  const badge = document.getElementById("faceClubBadge");
  const badgeLogo = document.getElementById("faceClubLogo");
  const badgeName = document.getElementById("faceClubName");
  const status = document.getElementById("cameraStatus");
  const startButton = document.getElementById("startCameraBtn");
  const changeButton = document.getElementById("changeFilterBtn");
  const stopButton = document.getElementById("stopCameraBtn");
  const gameSelect = document.getElementById("game");

  let cameraStream = null;
  let faceDetector = null;
  let animationId = null;
  let selectedClub = null;
  let lastVideoTime = -1;
  let detectorLoading = null;
  let lastStatusUpdate = 0;
  let spinTimer = null;
  let isSpinning = false;
  let autoSpinStarted = false;

  function setStatus(message, force = false) {
    const now = Date.now();
    if (force || now - lastStatusUpdate > 700) {
      status.textContent = message;
      lastStatusUpdate = now;
    }
  }

  function describeLoadError(error) {
    if (!error) return "Penyebab tidak tersedia";
    if (error instanceof Error) return error.message || error.name;
    // MediaPipe/WebAssembly kadang menolak Promise dengan Event, bukan Error.
    const parts = [];
    if (error.type) parts.push("event=" + error.type);
    if (error.message) parts.push("pesan=" + error.message);
    const target = error.target || error.currentTarget;
    if (target) {
      const source = target.src || target.href || target.currentSrc;
      if (source) parts.push("file=" + source);
      if (target.tagName) parts.push("elemen=" + target.tagName);
    }
    if (error.error && error.error.message) parts.push("detail=" + error.error.message);
    return parts.length ? parts.join(" | ") : Object.prototype.toString.call(error);
  }

  function availableClubs() {
    const database = window.clubDatabase || {};
    return (database[gameSelect.value] || []).filter(
      (club) => club && club.name && club.logo
    );
  }

  function chooseClub() {
    const clubs = availableClubs();
    if (!clubs.length) {
      selectedClub = null;
      badge.hidden = true;
      setStatus("Database logo klub belum tersedia.", true);
      return false;
    }

    selectedClub = clubs[Math.floor(Math.random() * clubs.length)];
    badgeLogo.src = selectedClub.logo;
    badgeLogo.alt = "Logo " + selectedClub.name;
    badgeName.textContent = selectedClub.name;

    if (faceDetector) {
      setStatus("Filter aktif: " + selectedClub.name, true);
    } else {
      badge.hidden = true;
      setStatus("Klub dipilih: " + selectedClub.name + ". Menunggu deteksi wajah.", true);
    }
    return true;
  }

  function startRoulette() {
    const clubs = availableClubs();
    if (!clubs.length || isSpinning) return;

    isSpinning = true;
    let elapsed = 0;
    let step = 55;
    let index = Math.floor(Math.random() * clubs.length);
    badge.hidden = false;
    badge.classList.add("is-spinning");
    changeButton.disabled = true;

    function tick() {
      if (!cameraStream) {
        isSpinning = false;
        badge.classList.remove("is-spinning");
        changeButton.disabled = false;
        return;
      }

      index = (index + 1 + Math.floor(Math.random() * 5)) % clubs.length;
      selectedClub = clubs[index];
      badgeLogo.src = selectedClub.logo;
      badgeLogo.alt = "Logo " + selectedClub.name;
      badgeName.textContent = selectedClub.name;
      elapsed += step;

      if (elapsed >= 3000) {
        selectedClub = clubs[Math.floor(Math.random() * clubs.length)];
        badgeLogo.src = selectedClub.logo;
        badgeLogo.alt = "Logo " + selectedClub.name;
        badgeName.textContent = selectedClub.name;
        badge.classList.remove("is-spinning");
        isSpinning = false;
        spinTimer = null;
        changeButton.disabled = false;
        setStatus("Hasil filter: " + selectedClub.name, true);
        return;
      }

      step = elapsed > 2100 ? Math.min(420, step + 75) :
        elapsed > 1300 ? Math.min(220, step + 28) :
        Math.min(100, step + 5);
      spinTimer = setTimeout(tick, step);
    }

    setStatus("Filter klub sedang mengacak...", true);
    tick();
  }

  async function loadFaceDetector() {
    if (faceDetector) return faceDetector;
    if (detectorLoading) return detectorLoading;

    detectorLoading = (async () => {
      setStatus("Menyiapkan mesin deteksi wajah lokal...", true);

      // FilesetResolver menambahkan "/" sendiri sebelum nama file WASM.
      // Jangan kirim basePath dengan trailing slash, karena akan menjadi //vision_wasm_internal.js.
      const wasmPath = new URL("./wasm/", document.baseURI).href.replace(/\/+$/, "");
      const modelPath = new URL("./models/face_detector.tflite", document.baseURI).href;

      // Ambil model sebagai byte lokal agar WebView tidak bergantung pada
      // pemuatan modelAssetPath internal yang dapat gagal pada file APK.
      const modelResponse = await fetch(modelPath);
      if (!modelResponse.ok) {
        throw new Error("Model wajah tidak ditemukan (" + modelResponse.status + "): " + modelPath);
      }

      const modelBuffer = await modelResponse.arrayBuffer();
      if (modelBuffer.byteLength < 100000) {
        throw new Error("File model wajah tidak lengkap (" + modelBuffer.byteLength + " byte).");
      }

      const vision = await FilesetResolver.forVisionTasks(wasmPath);
      const detector = await FaceDetector.createFromModelBuffer(
        vision,
        new Uint8Array(modelBuffer)
      );
      await detector.setOptions({
        runningMode: "VIDEO",
        minDetectionConfidence: 0.5
      });

      faceDetector = detector;
      return detector;
    })();

    try {
      return await detectorLoading;
    } finally {
      detectorLoading = null;
    }
  }

  function hideBadge() {
    badge.hidden = true;
  }

  function updateBadgePosition(detection) {
    const box = detection.boundingBox;
    const width = video.clientWidth;
    const height = video.clientHeight;
    const sourceWidth = video.videoWidth;
    const sourceHeight = video.videoHeight;

    if (!box || !sourceWidth || !sourceHeight || !width || !height) {
      hideBadge();
      return;
    }

    // Samakan koordinat deteksi dengan video yang memakai object-fit: cover.
    const scale = Math.max(width / sourceWidth, height / sourceHeight);
    const renderedWidth = sourceWidth * scale;
    const renderedHeight = sourceHeight * scale;
    const cropX = (width - renderedWidth) / 2;
    const cropY = (height - renderedHeight) / 2;

    const faceCenterX = (box.originX + box.width / 2) * scale + cropX;
    const faceTopY = box.originY * scale + cropY;
    const faceWidth = box.width * scale;

    // Pratinjau kamera depan dicerminkan secara horizontal.
    const mirroredX = width - faceCenterX;
    const badgeWidth = Math.max(68, Math.min(145, faceWidth * 1.05));
    const badgeTop = Math.max(12, faceTopY - 7);

    badge.style.left = mirroredX + "px";
    badge.style.top = badgeTop + "px";
    badge.style.width = badgeWidth + "px";
    badge.hidden = false;
  }

  function detectLoop() {
    if (!cameraStream || !faceDetector) return;

    if (video.readyState >= 2 && video.currentTime !== lastVideoTime) {
      lastVideoTime = video.currentTime;

      try {
        const result = faceDetector.detectForVideo(video, performance.now());
        const detections = result.detections || [];

        if (!detections.length) {
          hideBadge();
          setStatus("Kamera aktif. Wajah belum terdeteksi; hadapkan wajah ke kamera.");
        } else {
          const largest = detections.reduce((best, current) => {
            const bestArea = best.boundingBox.width * best.boundingBox.height;
            const currentArea = current.boundingBox.width * current.boundingBox.height;
            return currentArea > bestArea ? current : best;
          });

          if (!autoSpinStarted) {
            autoSpinStarted = true;
            startRoulette();
          }
          if (selectedClub) updateBadgePosition(largest);
          if (!isSpinning) setStatus("Wajah terdeteksi. Filter " + (selectedClub ? selectedClub.name : "klub") + " aktif.");
        }
      } catch (error) {
        console.error("Deteksi wajah gagal:", error);
        faceDetector = null;
        if (animationId !== null) cancelAnimationFrame(animationId);
        animationId = null;
        hideBadge();
        setStatus("Deteksi wajah berhenti. Matikan lalu aktifkan kamera untuk mencoba lagi.", true);
        return;
      }
    }

    animationId = requestAnimationFrame(detectLoop);
  }

  async function startCamera() {
    if (cameraStream) {
      setStatus("Kamera sudah aktif. Matikan kamera dahulu jika ingin memulai ulang.", true);
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatus("Fitur kamera tidak tersedia pada WebView ini.", true);
      return;
    }

    startButton.disabled = true;
    setStatus("Meminta izin kamera...", true);

    try {
      cameraStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: "user" },
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 24, max: 30 }
        }
      });

      video.srcObject = cameraStream;
      preview.classList.add("is-active");
      placeholder.hidden = true;
      await video.play();

      stopButton.disabled = false;
      changeButton.disabled = false;
      chooseClub();
      autoSpinStarted = false;
      setStatus("Kamera aktif. Menyiapkan deteksi wajah...", true);

      // Mesin deteksi memakai berkas lokal di APK, bukan CDN saat aplikasi berjalan.
      loadFaceDetector()
        .then(() => {
          if (!cameraStream) return;
          setStatus("Deteksi siap. Arahkan wajah ke kamera.", true);
          lastVideoTime = -1;
          if (animationId === null) animationId = requestAnimationFrame(detectLoop);
        })
        .catch((error) => {
          console.error("Gagal memuat deteksi wajah lokal:", error);
          faceDetector = null;
          hideBadge();
          if (cameraStream) {
            const detail = describeLoadError(error);
            setStatus("Kamera aktif, deteksi gagal: " + detail, true);
          }
        });
    } catch (error) {
      console.error("Kamera gagal diaktifkan:", error);
      stopCamera();
      if (error && (error.name === "NotAllowedError" || error.name === "PermissionDeniedError" || error.name === "SecurityError")) {
        setStatus("Izin kamera ditolak. Aktifkan izin Kamera di pengaturan Android.", true);
      } else if (error && error.name === "NotFoundError") {
        setStatus("Kamera depan tidak ditemukan.", true);
      } else {
        setStatus("Kamera gagal dibuka: " + (error.message || error.name || "kesalahan tidak diketahui"), true);
      }
    } finally {
      startButton.disabled = false;
    }
  }

  function stopCamera() {
    if (animationId !== null) {
      cancelAnimationFrame(animationId);
      animationId = null;
    }

    if (cameraStream) {
      cameraStream.getTracks().forEach((track) => track.stop());
      cameraStream = null;
    }

    video.pause();
    video.srcObject = null;
    preview.classList.remove("is-active");
    placeholder.hidden = false;
    if (spinTimer !== null) clearTimeout(spinTimer);
    spinTimer = null;
    isSpinning = false;
    autoSpinStarted = false;
    badge.classList.remove("is-spinning");
    hideBadge();
    changeButton.disabled = true;
    stopButton.disabled = true;
    setStatus("Kamera mati. Video tidak sedang digunakan.", true);
  }

  startButton.addEventListener("click", startCamera);
  changeButton.addEventListener("click", startRoulette);
  stopButton.addEventListener("click", stopCamera);

  gameSelect.addEventListener("change", () => {
    if (cameraStream) chooseClub();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && cameraStream) stopCamera();
  });

  window.addEventListener("pagehide", stopCamera);
})();

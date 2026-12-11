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

  function setStatus(message) {
    status.textContent = message;
  }

  function availableClubs() {
    const database = window.clubDatabase || {};
    const clubs = database[gameSelect.value] || [];
    return clubs.filter((club) => club && club.name && club.logo);
  }

  function chooseClub() {
    const clubs = availableClubs();
    if (!clubs.length) {
      setStatus("Logo klub belum tersedia. Periksa koneksi internet atau database klub.");
      badge.hidden = true;
      return false;
    }

    selectedClub = clubs[Math.floor(Math.random() * clubs.length)];
    badgeLogo.src = selectedClub.logo;
    badgeLogo.alt = "Logo " + selectedClub.name;
    badgeName.textContent = selectedClub.name;
    badge.hidden = false;
    setStatus("Filter aktif: " + selectedClub.name + ". Arahkan wajah ke kamera.");
    return true;
  }

  async function loadFaceDetector() {
    if (faceDetector) return faceDetector;
    if (detectorLoading) return detectorLoading;

    detectorLoading = (async () => {
      setStatus("Memuat mesin deteksi wajah. Tunggu sebentar...");
      const visionModule = await import(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22/+esm"
      );
      const vision = await visionModule.FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22/wasm"
      );
      faceDetector = await visionModule.FaceDetector.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite"
        },
        runningMode: "VIDEO",
        minDetectionConfidence: 0.55
      });
      return faceDetector;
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
    if (!box || !video.videoWidth || !video.videoHeight) {
      hideBadge();
      return;
    }

    const scaleX = video.clientWidth / video.videoWidth;
    const scaleY = video.clientHeight / video.videoHeight;
    const centerX = box.originX + (box.width / 2);
    const topY = box.originY;
    const faceWidth = box.width * scaleX;
    const badgeWidth = Math.max(64, Math.min(150, faceWidth * 0.9));

    // Video dicerminkan untuk kamera depan, sehingga posisi logo juga dibalik.
    const mirroredX = video.clientWidth - (centerX * scaleX);
    const top = Math.max(8, topY * scaleY - 5);

    badge.style.left = mirroredX + "px";
    badge.style.top = top + "px";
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
          setStatus("Wajah belum terdeteksi. Posisikan wajah menghadap kamera.");
        } else {
          const largest = detections.reduce((best, current) => {
            const bestArea = best.boundingBox.width * best.boundingBox.height;
            const currentArea = current.boundingBox.width * current.boundingBox.height;
            return currentArea > bestArea ? current : best;
          });
          updateBadgePosition(largest);
          setStatus("Wajah terdeteksi. Filter " + (selectedClub ? selectedClub.name : "klub") + " aktif.");
        }
      } catch (error) {
        console.error("Deteksi wajah gagal:", error);
        setStatus("Deteksi wajah mengalami kendala. Coba matikan lalu aktifkan kamera kembali.");
      }
    }

    animationId = requestAnimationFrame(detectLoop);
  }

  async function startCamera() {
    if (cameraStream) return;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatus("Kamera tidak didukung di perangkat atau WebView ini.");
      return;
    }

    startButton.disabled = true;
    setStatus("Meminta izin kamera. Pilih Izinkan jika muncul permintaan Android.");

    try {
      cameraStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: "user",
          width: { ideal: 640 },
          height: { ideal: 480 }
        }
      });

      video.srcObject = cameraStream;
      await video.play();
      preview.classList.add("is-active");
      placeholder.hidden = true;

      await loadFaceDetector();
      if (!chooseClub()) {
        stopCamera();
        return;
      }

      changeButton.disabled = false;
      stopButton.disabled = false;
      setStatus("Kamera aktif. Posisikan wajah di tengah pratinjau.");
      lastVideoTime = -1;
      animationId = requestAnimationFrame(detectLoop);
    } catch (error) {
      console.error("Kamera gagal diaktifkan:", error);
      stopCamera();
      if (error && (error.name === "NotAllowedError" || error.name === "PermissionDeniedError")) {
        setStatus("Izin kamera ditolak. Aktifkan izin Kamera untuk Random Club PS di pengaturan Android.");
      } else if (error && error.name === "NotFoundError") {
        setStatus("Kamera depan tidak ditemukan pada perangkat ini.");
      } else {
        setStatus("Kamera atau mesin deteksi gagal dimuat. Periksa izin kamera dan koneksi internet, lalu coba lagi.");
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
    hideBadge();
    changeButton.disabled = true;
    stopButton.disabled = true;
    setStatus("Kamera mati. Video tidak sedang digunakan.");
  }

  startButton.addEventListener("click", startCamera);
  changeButton.addEventListener("click", chooseClub);
  stopButton.addEventListener("click", stopCamera);

  gameSelect.addEventListener("change", () => {
    if (cameraStream) chooseClub();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && cameraStream) stopCamera();
  });

  window.addEventListener("pagehide", stopCamera);
})();

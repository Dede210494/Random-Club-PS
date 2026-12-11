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
  let detectorAvailable = false;

  function setStatus(message) {
    status.textContent = message;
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
      setStatus("Kamera aktif, tetapi database logo klub belum tersedia.");
      badge.hidden = true;
      return false;
    }

    selectedClub = clubs[Math.floor(Math.random() * clubs.length)];
    badgeLogo.src = selectedClub.logo;
    badgeLogo.alt = "Logo " + selectedClub.name;
    badgeName.textContent = selectedClub.name;
    badge.hidden = false;

    if (detectorAvailable) {
      setStatus("Kamera dan filter aktif: " + selectedClub.name + ".");
    } else if (cameraStream) {
      setStatus("Kamera aktif. Deteksi wajah belum siap; logo sementara ditampilkan di pratinjau.");
    }
    return true;
  }

  async function loadFaceDetector() {
    if (faceDetector) return faceDetector;
    if (detectorLoading) return detectorLoading;

    detectorLoading = (async () => {
      setStatus("Kamera aktif. Sedang memuat mesin deteksi wajah...");
      const visionModule = await import(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22/+esm"
      );
      const vision = await visionModule.FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22/wasm"
      );
      const detector = await visionModule.FaceDetector.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite"
        },
        runningMode: "VIDEO",
        minDetectionConfidence: 0.55
      });
      faceDetector = detector;
      detectorAvailable = true;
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
    if (!box || !video.videoWidth || !video.videoHeight) {
      hideBadge();
      return;
    }

    const scaleX = video.clientWidth / video.videoWidth;
    const scaleY = video.clientHeight / video.videoHeight;
    const centerX = box.originX + box.width / 2;
    const faceWidth = box.width * scaleX;
    const badgeWidth = Math.max(64, Math.min(150, faceWidth * 0.9));
    const mirroredX = video.clientWidth - centerX * scaleX;
    const top = Math.max(8, box.originY * scaleY - 5);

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
          setStatus("Kamera aktif. Wajah belum terdeteksi; posisikan wajah menghadap kamera.");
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
        detectorAvailable = false;
        faceDetector = null;
        if (animationId !== null) cancelAnimationFrame(animationId);
        animationId = null;
        setStatus("Kamera tetap aktif, tetapi deteksi wajah gagal. Periksa koneksi internet lalu coba aktifkan ulang.");
        return;
      }
    }

    animationId = requestAnimationFrame(detectLoop);
  }

  async function startCamera() {
    if (cameraStream) return;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatus("Fitur kamera tidak tersedia pada WebView ini. Pastikan aplikasi memakai HTTPS atau Capacitor Android.");
      return;
    }

    startButton.disabled = true;
    setStatus("Meminta izin kamera. Pilih Izinkan jika Android menampilkan permintaan.");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: "user" },
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 24, max: 30 }
        }
      });

      cameraStream = stream;
      video.srcObject = stream;
      preview.classList.add("is-active");
      placeholder.hidden = true;

      await new Promise((resolve, reject) => {
        if (video.readyState >= 2) {
          resolve();
          return;
        }
        const onReady = () => {
          cleanup();
          resolve();
        };
        const onError = () => {
          cleanup();
          reject(new Error("Video stream tidak dapat diputar."));
        };
        const cleanup = () => {
          video.removeEventListener("loadeddata", onReady);
          video.removeEventListener("error", onError);
        };
        video.addEventListener("loadeddata", onReady, { once: true });
        video.addEventListener("error", onError, { once: true });
        video.play().catch((error) => {
          cleanup();
          reject(error);
        });
      });
      await video.play();

      stopButton.disabled = false;
      changeButton.disabled = false;
      chooseClub();
      setStatus("Kamera aktif. Memuat deteksi wajah di latar belakang...");

      // Deteksi wajah tidak boleh mematikan kamera jika CDN/model gagal dimuat.
      loadFaceDetector()
        .then(() => {
          if (!cameraStream) return;
          setStatus("Kamera aktif. Posisikan wajah di tengah pratinjau.");
          lastVideoTime = -1;
          if (animationId === null) animationId = requestAnimationFrame(detectLoop);
        })
        .catch((error) => {
          console.error("Mesin deteksi wajah gagal dimuat:", error);
          detectorAvailable = false;
          faceDetector = null;
          if (cameraStream) {
            setStatus("Kamera tetap aktif, tetapi mesin deteksi wajah gagal dimuat. Periksa koneksi internet; kamera tidak dimatikan.");
          }
        });
    } catch (error) {
      console.error("Kamera gagal diaktifkan:", error);
      stopCamera();
      if (error && (error.name === "NotAllowedError" || error.name === "PermissionDeniedError" || error.name === "SecurityError")) {
        setStatus("Izin kamera ditolak atau diblokir. Aktifkan izin Kamera untuk Random Club PS di pengaturan Android.");
      } else if (error && error.name === "NotFoundError") {
        setStatus("Kamera depan tidak ditemukan pada perangkat ini.");
      } else {
        setStatus("Kamera gagal dibuka: " + (error.message || error.name || "kesalahan tidak diketahui"));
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

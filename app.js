(() => {
  const DRIVE_PACK_URL =
    "https://drive.google.com/drive/folders/1DqZUKFppyFybNnCZoedPv1bFt3cSe20b";
  const DEFAULT_QR_SRC = "assets/upi-qr.png";
  const DEFAULT_UPI_LINK =
    "upi://pay?pa=abhigyank@fam&pn=FRAMECRAFT&am=69&cu=INR&tn=3D%20Science%20Shorts%20Skill%20Pack";

  const modal = document.getElementById("checkout-modal");
  const modalCard = document.getElementById("checkout-modal-card");
  const closeBtn = document.getElementById("close-checkout-btn");
  const openBtns = document.querySelectorAll(".open-checkout-btn");

  const checkoutBody = document.getElementById("checkout-body");
  const successScreen = document.getElementById("checkout-success-screen");
  const successOrderId = document.getElementById("success-order-id");
  const successUtr = document.getElementById("success-utr");
  const driveCountdown = document.getElementById("drive-countdown");
  const successCloseBtn = document.getElementById("success-close-btn");

  const qrImg = document.querySelector(".qr-img");
  const upiAppBtn = document.querySelector(".upi-app-btn");
  const copyBtn = document.getElementById("copy-upi-btn");
  const copyBtnText = document.getElementById("copy-btn-text");
  const upiIdText = document.getElementById("upi-id-text").textContent.trim();

  const proofForm = document.getElementById("proof-form");
  const contactInput = document.getElementById("proof-contact");
  const utrInput = document.getElementById("proof-utr");
  const utrCounter = document.getElementById("utr-counter");
  const fileInput = document.getElementById("proof-file");
  const uploadTriggerBtn = document.getElementById("upload-trigger-btn");
  const uploadBtnLabel = document.getElementById("upload-btn-label");
  const uploadError = document.getElementById("upload-error");
  const submitBtn = document.getElementById("submit-proof-btn");

  let selectedFile = null;
  let copyTimer = null;
  let countdownTimer = null;
  let pollTimer = null;
  let activeOrderId = null;
  let orderPaid = false;

  // Ensure all sample videos autoplay muted in loop
  document.querySelectorAll(".sample-video").forEach((video) => {
    video.muted = true;
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        // Retry once user interacts if browser blocks initial autoplay
      });
    }
  });

  // Scroll reveal observer
  const revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    revealEls.forEach((el) => observer.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("is-visible"));
  }

  function clearCountdown() {
    if (countdownTimer) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }
  }

  function clearPolling() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  function showSuccessAndOpenDrive(orderId, utrValue) {
    clearPolling();
    orderPaid = true;
    successOrderId.textContent = orderId || generateOrderId();
    successUtr.textContent = utrValue || "UPI Verified";

    checkoutBody.hidden = true;
    successScreen.hidden = false;
    modal.scrollTop = 0;

    let secondsLeft = 2;
    driveCountdown.textContent = `Opening Google Drive in ${secondsLeft}s...`;

    clearCountdown();
    countdownTimer = setInterval(() => {
      secondsLeft -= 1;
      if (secondsLeft > 0) {
        driveCountdown.textContent = `Opening Google Drive in ${secondsLeft}s...`;
      } else {
        clearCountdown();
        driveCountdown.textContent = "Google Drive opened in a new tab.";
        window.open(DRIVE_PACK_URL, "_blank", "noopener,noreferrer");
      }
    }, 1000);
  }

  async function createGatewayOrder() {
    try {
      const res = await fetch("/api/orders/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: 69 }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (!data.ok || !data.orderId) return;

      activeOrderId = data.orderId;
      if (data.qrImage && qrImg) {
        qrImg.src = data.qrImage;
      }
      if (data.upiUri && upiAppBtn) {
        upiAppBtn.href = data.upiUri;
      }

      if (data.paid === true || data.status === "PAID") {
        showSuccessAndOpenDrive(activeOrderId, "UPI Verified");
        return;
      }

      startStatusPolling(activeOrderId);
    } catch {
      // Keep default static QR + manual proof fallback active
    }
  }

  function startStatusPolling(orderId) {
    clearPolling();
    pollTimer = setInterval(async () => {
      if (modal.hidden || orderPaid || activeOrderId !== orderId) {
        clearPolling();
        return;
      }
      try {
        const res = await fetch(
          `/api/orders/${encodeURIComponent(orderId)}/status`
        );
        if (!res.ok) return;
        const data = await res.json();
        if (data.paid === true || data.status === "PAID") {
          showSuccessAndOpenDrive(orderId, data.utr || "UPI Verified");
        } else if (data.status === "CANCELLED" || data.status === "EXPIRED") {
          clearPolling();
        }
      } catch {
        // Ignore transient network hiccups during polling
      }
    }, 3000);
  }

  function cancelPendingOrder() {
    if (!activeOrderId || orderPaid) return;
    const orderIdToCancel = activeOrderId;
    activeOrderId = null;
    fetch(`/api/orders/${encodeURIComponent(orderIdToCancel)}/cancel`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
      keepalive: true,
    }).catch(() => {});
  }

  function resetCheckoutView() {
    clearCountdown();
    clearPolling();
    activeOrderId = null;
    orderPaid = false;
    if (qrImg) qrImg.src = DEFAULT_QR_SRC;
    if (upiAppBtn) upiAppBtn.href = DEFAULT_UPI_LINK;
    checkoutBody.hidden = false;
    successScreen.hidden = true;
    proofForm.reset();
    selectedFile = null;
    utrCounter.textContent = "0/12";
    uploadTriggerBtn.classList.remove("has-file");
    uploadBtnLabel.textContent = "Upload screenshot (PNG, JPG, WebP • max 5 MB)";
    uploadError.hidden = true;
    uploadError.textContent = "";
    submitBtn.disabled = true;
  }

  // Modal open / close
  function openModal() {
    resetCheckoutView();
    modal.hidden = false;
    modal.scrollTop = 0;
    document.body.style.overflow = "hidden";
    closeBtn.focus();
    createGatewayOrder();
  }

  function closeModal() {
    clearCountdown();
    clearPolling();
    cancelPendingOrder();
    modal.hidden = true;
    document.body.style.overflow = "";
  }

  openBtns.forEach((btn) => {
    btn.addEventListener("click", openModal);
  });

  closeBtn.addEventListener("click", closeModal);
  successCloseBtn.addEventListener("click", closeModal);

  modal.addEventListener("click", (e) => {
    if (!modalCard.contains(e.target)) {
      closeModal();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.hidden) {
      closeModal();
    }
  });

  // Copy UPI ID
  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(upiIdText);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = upiIdText;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }

    copyBtn.classList.add("copied");
    copyBtnText.textContent = "Copied";
    if (copyTimer) clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      copyBtn.classList.remove("copied");
      copyBtnText.textContent = "Copy";
    }, 2000);
  });

  // Form validation state
  function updateSubmitState() {
    const contactValid = contactInput.value.trim().length > 0;
    const utrValid = /^\d{12}$/.test(utrInput.value.trim());
    const fileValid = Boolean(selectedFile);
    submitBtn.disabled = !(contactValid && utrValid && fileValid);
  }

  contactInput.addEventListener("input", updateSubmitState);

  utrInput.addEventListener("input", () => {
    const digitsOnly = utrInput.value.replace(/\D/g, "").slice(0, 12);
    if (utrInput.value !== digitsOnly) {
      utrInput.value = digitsOnly;
    }
    utrCounter.textContent = `${digitsOnly.length}/12`;
    updateSubmitState();
  });

  uploadTriggerBtn.addEventListener("click", () => {
    fileInput.click();
  });

  fileInput.addEventListener("change", () => {
    uploadError.hidden = true;
    uploadError.textContent = "";

    const file = fileInput.files && fileInput.files[0];
    if (!file) {
      selectedFile = null;
      uploadTriggerBtn.classList.remove("has-file");
      uploadBtnLabel.textContent = "Upload screenshot (PNG, JPG, WebP • max 5 MB)";
      updateSubmitState();
      return;
    }

    const allowedTypes = ["image/png", "image/jpeg", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      selectedFile = null;
      fileInput.value = "";
      uploadTriggerBtn.classList.remove("has-file");
      uploadBtnLabel.textContent = "Upload screenshot (PNG, JPG, WebP • max 5 MB)";
      uploadError.textContent = "Please select a PNG, JPG, or WebP image.";
      uploadError.hidden = false;
      updateSubmitState();
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      selectedFile = null;
      fileInput.value = "";
      uploadTriggerBtn.classList.remove("has-file");
      uploadBtnLabel.textContent = "Upload screenshot (PNG, JPG, WebP • max 5 MB)";
      uploadError.textContent = "File exceeds 5 MB limit.";
      uploadError.hidden = false;
      updateSubmitState();
      return;
    }

    selectedFile = file;
    const sizeKb = Math.max(1, Math.round(file.size / 1024));
    uploadTriggerBtn.classList.add("has-file");
    uploadBtnLabel.textContent = `${file.name} (${sizeKb} KB)`;
    updateSubmitState();
  });

  function generateOrderId() {
    const code = Math.floor(1000 + Math.random() * 9000);
    return `FC-${code}`;
  }

  proofForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (submitBtn.disabled) return;

    const utrValue = utrInput.value.trim();
    showSuccessAndOpenDrive(activeOrderId || generateOrderId(), utrValue);
  });
})();

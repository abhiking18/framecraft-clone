(() => {
  const DEFAULT_DRIVE_URL =
    "https://drive.google.com/drive/folders/1DqZUKFppyFybNnCZoedPv1bFt3cSe20b";
  const STORAGE_ORDER_KEY = "framecraft_active_order_id";

  const modal = document.getElementById("checkout-modal");
  const modalCard = document.getElementById("checkout-modal-card");
  const closeBtn = document.getElementById("close-checkout-btn");
  const openBtns = document.querySelectorAll(".open-checkout-btn");

  const loadingView = document.getElementById("checkout-loading");
  const paymentView = document.getElementById("checkout-payment");
  const errorView = document.getElementById("checkout-error");
  const successView = document.getElementById("checkout-success-screen");

  const amountEl = document.getElementById("payzapi-amount");
  const orderIdEl = document.getElementById("payzapi-order-id");
  const qrImgEl = document.getElementById("payzapi-qr-img");
  const expiryEl = document.getElementById("payzapi-expiry");
  const upiBtnEl = document.getElementById("payzapi-upi-btn");
  const hostedLinkEl = document.getElementById("payzapi-hosted-link");

  const errorTitleEl = document.getElementById("checkout-error-title");
  const errorMsgEl = document.getElementById("checkout-error-msg");
  const retryBtn = document.getElementById("retry-order-btn");
  const errorCloseBtn = document.getElementById("error-close-btn");

  const successOrderIdEl = document.getElementById("success-order-id");
  const successUtrEl = document.getElementById("success-utr");
  const driveCountdownEl = document.getElementById("drive-countdown");
  const openDriveBtn = document.getElementById("open-drive-btn");
  const successCloseBtn = document.getElementById("success-close-btn");

  let activeOrderId = null;
  let pollTimer = null;
  let expiryTimer = null;
  let redirectTimer = null;
  let isCheckingStatus = false;

  // Ensure all sample videos autoplay muted in loop
  document.querySelectorAll(".sample-video").forEach((video) => {
    video.muted = true;
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {});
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

  function saveActiveOrderId(orderId) {
    try {
      if (orderId) {
        localStorage.setItem(STORAGE_ORDER_KEY, orderId);
      }
    } catch {
      // Ignore storage errors in restricted browsing modes
    }
  }

  function getSavedOrderId() {
    try {
      return localStorage.getItem(STORAGE_ORDER_KEY);
    } catch {
      return null;
    }
  }

  function clearSavedOrderId() {
    try {
      localStorage.removeItem(STORAGE_ORDER_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  function clearAllTimers() {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
    if (expiryTimer) {
      clearInterval(expiryTimer);
      expiryTimer = null;
    }
    if (redirectTimer) {
      clearInterval(redirectTimer);
      redirectTimer = null;
    }
  }

  function showView(viewName) {
    loadingView.hidden = viewName !== "loading";
    paymentView.hidden = viewName !== "payment";
    errorView.hidden = viewName !== "error";
    successView.hidden = viewName !== "success";
    modal.scrollTop = 0;
  }

  function showErrorState(title, message) {
    clearAllTimers();
    clearSavedOrderId();
    activeOrderId = null;
    errorTitleEl.textContent = title;
    errorMsgEl.textContent = message;
    showView("error");
  }

  function showVerifiedSuccess(orderId, utr, driveUrl) {
    clearAllTimers();
    clearSavedOrderId();
    activeOrderId = null;

    const targetDriveUrl = driveUrl || DEFAULT_DRIVE_URL;
    successOrderIdEl.textContent = orderId || "—";
    successUtrEl.textContent = utr || "Verified";
    openDriveBtn.href = targetDriveUrl;

    if (modal.hidden) {
      modal.hidden = false;
      document.body.style.overflow = "hidden";
    }
    showView("success");

    let secondsLeft = 2;
    driveCountdownEl.textContent = `Opening Google Drive in ${secondsLeft}s...`;
    redirectTimer = setInterval(() => {
      secondsLeft -= 1;
      if (secondsLeft > 0) {
        driveCountdownEl.textContent = `Opening Google Drive in ${secondsLeft}s...`;
      } else {
        clearInterval(redirectTimer);
        redirectTimer = null;
        driveCountdownEl.textContent = "Redirecting to Google Drive...";
        window.location.href = targetDriveUrl;
      }
    }, 1000);
  }

  function startExpiryCountdown(expiresAt) {
    if (!expiresAt) {
      expiryEl.textContent = "10:00";
      return;
    }

    const expiryMs = new Date(expiresAt).getTime();
    if (!Number.isFinite(expiryMs)) {
      expiryEl.textContent = "10:00";
      return;
    }

    function tick() {
      const remainingSec = Math.max(0, Math.floor((expiryMs - Date.now()) / 1000));
      const mins = String(Math.floor(remainingSec / 60)).padStart(2, "0");
      const secs = String(remainingSec % 60).padStart(2, "0");
      expiryEl.textContent = `${mins}:${secs}`;

      if (remainingSec <= 0) {
        showErrorState(
          "Order Expired",
          "This payment session has expired. Generate a fresh ₹69 order to continue."
        );
      }
    }

    tick();
    expiryTimer = setInterval(tick, 1000);
  }

  async function checkOrderStatus(orderId) {
    if (!orderId || isCheckingStatus) return;
    isCheckingStatus = true;
    try {
      const res = await fetch(
        `/api/pay/status?order_id=${encodeURIComponent(orderId)}`
      );
      const data = await res.json();
      if (data.verified === true) {
        showVerifiedSuccess(
          data.order_id || orderId,
          data.utr,
          data.drive_url
        );
        return;
      }
      const statusLower = String(data.status || "").toLowerCase();
      if (
        statusLower === "expired" ||
        statusLower === "failed" ||
        statusLower === "cancelled"
      ) {
        showErrorState(
          statusLower === "expired" ? "Order Expired" : "Payment Failed",
          "This payment session is no longer active. Please try again to generate a new QR code."
        );
      }
    } catch {
      // Keep polling on transient network error
    } finally {
      isCheckingStatus = false;
    }
  }

  function startStatusPolling(orderId) {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(() => {
      if (modal.hidden || activeOrderId !== orderId) {
        clearAllTimers();
        return;
      }
      checkOrderStatus(orderId);
    }, 3000);
  }

  async function createPayZapiOrder() {
    clearAllTimers();
    clearSavedOrderId();
    activeOrderId = null;
    showView("loading");

    const createUrl = "/api/pay/create";
    try {
      const res = await fetch(createUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      const rawText = await res.text();
      let data = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        const msg = `Invalid JSON response (HTTP ${res.status}) from ${createUrl}.`;
        console.error("[PayZapi create]", msg, rawText.slice(0, 200));
        showErrorState(`Server Error (HTTP ${res.status})`, msg);
        return;
      }

      if (!res.ok || !data.ok || !data.order_id) {
        const msg = data.error || `HTTP ${res.status} from ${createUrl}`;
        console.error("[PayZapi create] failed:", res.status, data);
        showErrorState(`Order Error (HTTP ${res.status})`, msg);
        return;
      }

      activeOrderId = data.order_id;
      saveActiveOrderId(data.order_id);

      const payableNum = Number(data.payable_amount ?? data.amount ?? 69);
      amountEl.textContent = `₹${Number.isFinite(payableNum) ? payableNum.toFixed(2) : "69.00"}`;
      orderIdEl.textContent = data.order_id;

      const qrCenterEl = qrImgEl.closest(".qr-center");
      if (data.qr_data) {
        qrImgEl.src = data.qr_data;
        qrImgEl.hidden = false;
        if (qrCenterEl) qrCenterEl.hidden = false;
      } else {
        qrImgEl.hidden = true;
        if (qrCenterEl) qrCenterEl.hidden = true;
      }

      if (data.upi_link) {
        upiBtnEl.href = data.upi_link;
        upiBtnEl.hidden = false;
      } else {
        upiBtnEl.hidden = true;
      }

      if (data.payment_url) {
        hostedLinkEl.href = data.payment_url;
        hostedLinkEl.hidden = false;
        window.open(data.payment_url, "_blank", "noopener,noreferrer");
      } else {
        hostedLinkEl.hidden = true;
      }

      showView("payment");
      startExpiryCountdown(data.expires_at);
      startStatusPolling(data.order_id);
    } catch (err) {
      const detail = err?.message || String(err);
      console.error("[PayZapi create] network error:", detail, err);
      showErrorState(
        "Connection Error",
        `Request to ${createUrl} failed (${detail}).`
      );
    }
  }

  function handleTabReturn() {
    if (document.visibilityState && document.visibilityState !== "visible") {
      return;
    }
    const orderIdToCheck = activeOrderId || getSavedOrderId();
    if (orderIdToCheck) {
      checkOrderStatus(orderIdToCheck);
    }
  }

  document.addEventListener("visibilitychange", handleTabReturn);
  window.addEventListener("focus", handleTabReturn);

  function openModal() {
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    closeBtn.focus();
    createPayZapiOrder();
  }

  function closeModal() {
    clearAllTimers();
    activeOrderId = null;
    modal.hidden = true;
    document.body.style.overflow = "";
  }

  openBtns.forEach((btn) => {
    btn.addEventListener("click", openModal);
  });

  closeBtn.addEventListener("click", closeModal);
  errorCloseBtn.addEventListener("click", closeModal);
  successCloseBtn.addEventListener("click", closeModal);
  retryBtn.addEventListener("click", createPayZapiOrder);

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

  // If user returns to the site with a pending order in localStorage, check immediately
  const savedOrder = getSavedOrderId();
  if (savedOrder) {
    checkOrderStatus(savedOrder);
  }
})();

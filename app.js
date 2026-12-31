(() => {
  const PRODUCTS = {
    "science-shorts": {
      id: "science-shorts",
      name: "3D Science Shorts Skill Pack",
      amount: 69,
      originalAmount: 229,
      discountLabel: "70% OFF",
      driveUrl:
        "https://drive.google.com/drive/folders/1DqZUKFppyFybNnCZoedPv1bFt3cSe20b",
      ctaText: "Open Skill Pack on Google Drive →",
      packItems: [
        { file: "1_GUIDE.pdf", desc: "5-step quick-start guide" },
        { file: "2_SKILL.md", desc: "Claude skill file" },
        {
          file: "3_FLOW_AI_PROMPTS",
          desc: "Copy-paste Flow AI Agent Mode & editing prompts",
        },
      ],
    },
    "lwr-animation": {
      id: "lwr-animation",
      name: "LWR Complete Animation Bundle",
      amount: 39,
      originalAmount: 299,
      discountLabel: "87% OFF",
      driveUrl:
        "https://drive.google.com/file/d/1kVrsgQW1uzjzviE7tQOyLrNaqY9WqU-q/view?usp=drivesdk",
      ctaText: "Download Animation Bundle ZIP →",
      packItems: [
        {
          file: "LWR_Bundle.zip",
          desc: "329.6 MB complete 6-workshop Blender ZIP",
        },
        {
          file: "6x SKILL.md",
          desc: "Story, Acting, Camera, World, Lighting & VFX skills",
        },
        {
          file: "07 - The Mill",
          desc: ".blend rigs, RobotExpressive.glb, guides & MP4",
        },
      ],
    },
  };

  function getProductConfig(productId) {
    return PRODUCTS[productId] || PRODUCTS["science-shorts"];
  }

  const STORAGE_ORDER_KEY = "framecraft_active_order";

  function ensureCheckoutModal() {
    if (document.getElementById("checkout-modal")) return;
    const wrapper = document.createElement("div");
    wrapper.innerHTML = `
      <div
        id="checkout-modal"
        class="modal-backdrop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkout-modal-title"
        hidden
      >
        <div class="modal-card" id="checkout-modal-card">
          <button
            type="button"
            id="close-checkout-btn"
            aria-label="Close checkout"
            class="modal-close-btn"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="icon-close" aria-hidden="true">
              <path d="M18 6 6 18"></path>
              <path d="m6 6 12 12"></path>
            </svg>
          </button>

          <div class="checkout-stepper" id="checkout-stepper" aria-label="Checkout progress">
            <span class="stepper-item is-active" data-step="create">01 Create</span>
            <span class="stepper-sep" aria-hidden="true">›</span>
            <span class="stepper-item" data-step="pay">02 Pay UPI</span>
            <span class="stepper-sep" aria-hidden="true">›</span>
            <span class="stepper-item" data-step="unlock">03 Unlocked</span>
          </div>

          <!-- 1. Loading State -->
          <div class="checkout-state checkout-loading" id="checkout-loading">
            <div class="spinner" aria-hidden="true"></div>
            <p class="modal-product-pill" id="loading-product-name">3D Science Shorts Skill Pack</p>
            <h2 class="modal-title">Creating UPI Order...</h2>
            <p class="modal-subtitle" id="checkout-loading-subtitle">
              Generating your live ₹69 FamPay QR code and payment session.
            </p>
          </div>

          <!-- 2. Active PayZapi Payment State -->
          <div class="modal-content" id="checkout-payment" hidden>
            <div class="modal-header">
              <p class="modal-product-pill" id="payment-product-name">3D Science Shorts Skill Pack</p>
              <div class="modal-badge-row">
                <span class="modal-off" id="modal-discount-off">70% OFF</span>
                <span class="text-muted">•</span>
                <span class="price-strike text-muted tabular-nums" id="modal-discount-was">₹229</span>
              </div>
              <h2 id="checkout-modal-title" class="modal-title">
                Pay <span id="payzapi-amount" class="text-red tabular-nums">₹69.00</span>
              </h2>
              <p class="modal-subtitle">
                Scan QR or pay via any UPI app. Instant automatic unlock after payment.
              </p>
            </div>

            <div class="qr-panel">
              <div class="order-meta-row">
                <span class="order-meta-label">Order ID</span>
                <span id="payzapi-order-id" class="order-meta-value">—</span>
              </div>

              <div class="qr-center">
                <div class="qr-white-box qr-rounded">
                  <img
                    id="payzapi-qr-img"
                    src=""
                    alt="Scan to pay"
                    class="qr-img"
                  />
                </div>
              </div>

              <div class="order-meta-row">
                <span class="order-meta-label">Expires In</span>
                <span id="payzapi-expiry" class="order-expiry-value tabular-nums">--:--</span>
              </div>

              <div class="upi-copy-row" id="upi-copy-row" hidden>
                <span class="upi-id-text" id="payzapi-upi-id">—</span>
                <button type="button" id="copy-upi-btn" class="copy-upi-btn">Copy UPI</button>
              </div>

              <a
                id="payzapi-upi-btn"
                href="#"
                class="upi-app-btn"
              >
                Pay via UPI App
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="icon-ext" aria-hidden="true">
                  <path d="M15 3h6v6"></path>
                  <path d="M10 14 21 3"></path>
                  <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                </svg>
              </a>

              <button type="button" id="verify-now-btn" class="verify-now-btn">
                I've Paid — Check Status Now
              </button>

              <a
                id="payzapi-hosted-link"
                href="#"
                target="_blank"
                rel="noopener noreferrer"
                class="hosted-pay-link"
              >
                Open Hosted Payment Page
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="icon-arrow" aria-hidden="true">
                  <path d="M7 7h10v10"></path>
                  <path d="M7 17 17 7"></path>
                </svg>
              </a>
            </div>

            <div class="waiting-indicator" role="status" aria-live="polite">
              <span class="pulse-dot" aria-hidden="true"></span>
              <span id="waiting-status-text">Checking automatically every 3s...</span>
            </div>
          </div>

          <!-- 3. Expired / Error State -->
          <div class="checkout-state checkout-error" id="checkout-error" hidden>
            <div class="error-icon-circle" aria-hidden="true">!</div>
            <h2 id="checkout-error-title" class="modal-title">Order Expired</h2>
            <p id="checkout-error-msg" class="modal-subtitle">
              This payment session expired or could not be created. Generate a new order to continue.
            </p>
            <div class="success-actions">
              <button type="button" id="retry-order-btn" class="drive-pack-btn">
                Try Again
              </button>
              <button type="button" id="error-close-btn" class="success-close-btn">
                Close
              </button>
            </div>
          </div>

          <!-- 4. Verified Success Screen -->
          <div class="success-screen" id="checkout-success-screen" hidden>
            <div class="success-check-wrap" aria-hidden="true">
              <div class="success-check-circle">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.75" stroke-linecap="round" stroke-linejoin="round" class="success-check-svg">
                  <path d="M5 13l4 4L19 7"></path>
                </svg>
              </div>
            </div>

            <p class="modal-product-pill" id="success-product-name">3D Science Shorts Skill Pack</p>
            <h2 class="success-title">Payment Verified!</h2>

            <ul id="success-pack-list" class="success-pack-list" aria-label="Included in download"></ul>

            <div class="success-details">
              <div class="success-detail-row">
                <span class="success-detail-label">Order ID</span>
                <span id="success-order-id" class="success-detail-value">—</span>
              </div>
              <div class="success-detail-row">
                <span class="success-detail-label">UTR / Reference</span>
                <span id="success-utr" class="success-detail-value tabular-nums">—</span>
              </div>
            </div>

            <p id="drive-countdown" class="drive-countdown tabular-nums">
              Opening Google Drive in 2s...
            </p>

            <div class="success-actions">
              <a
                href="#"
                target="_blank"
                rel="noopener noreferrer"
                id="open-drive-btn"
                class="drive-pack-btn"
              >
                Open on Google Drive →
              </a>
              <button type="button" id="success-close-btn" class="success-close-btn">
                Close
              </button>
            </div>
          </div>
        </div>
      </div>

      <div id="pending-order-bar" class="pending-order-bar" hidden>
        <div class="pending-order-info">
          <span class="pulse-dot" aria-hidden="true"></span>
          <span id="pending-order-label">Pending UPI order</span>
        </div>
        <div class="pending-order-actions">
          <button type="button" id="resume-order-btn" class="pending-resume-btn">Check</button>
          <button type="button" id="dismiss-order-btn" class="pending-dismiss-btn" aria-label="Dismiss pending order">✕</button>
        </div>
      </div>
    `;
    while (wrapper.firstElementChild) {
      document.body.appendChild(wrapper.firstElementChild);
    }
  }

  ensureCheckoutModal();

  const modal = document.getElementById("checkout-modal");
  const modalCard = document.getElementById("checkout-modal-card");
  const closeBtn = document.getElementById("close-checkout-btn");
  const openBtns = document.querySelectorAll(".open-checkout-btn");

  const stepperItems = document.querySelectorAll("#checkout-stepper .stepper-item");
  const loadingView = document.getElementById("checkout-loading");
  const loadingProductEl = document.getElementById("loading-product-name");
  const loadingSubtitleEl = document.getElementById("checkout-loading-subtitle");
  const paymentView = document.getElementById("checkout-payment");
  const paymentProductEl = document.getElementById("payment-product-name");
  const errorView = document.getElementById("checkout-error");
  const successView = document.getElementById("checkout-success-screen");
  const successProductEl = document.getElementById("success-product-name");

  const discountOffEl = document.getElementById("modal-discount-off");
  const discountWasEl = document.getElementById("modal-discount-was");
  const amountEl = document.getElementById("payzapi-amount");
  const orderIdEl = document.getElementById("payzapi-order-id");
  const qrImgEl = document.getElementById("payzapi-qr-img");
  const expiryEl = document.getElementById("payzapi-expiry");
  const upiCopyRowEl = document.getElementById("upi-copy-row");
  const upiIdTextEl = document.getElementById("payzapi-upi-id");
  const copyUpiBtn = document.getElementById("copy-upi-btn");
  const upiBtnEl = document.getElementById("payzapi-upi-btn");
  const verifyNowBtn = document.getElementById("verify-now-btn");
  const hostedLinkEl = document.getElementById("payzapi-hosted-link");
  const waitingStatusTextEl = document.getElementById("waiting-status-text");

  const errorTitleEl = document.getElementById("checkout-error-title");
  const errorMsgEl = document.getElementById("checkout-error-msg");
  const retryBtn = document.getElementById("retry-order-btn");
  const errorCloseBtn = document.getElementById("error-close-btn");

  const successPackListEl = document.getElementById("success-pack-list");
  const successOrderIdEl = document.getElementById("success-order-id");
  const successUtrEl = document.getElementById("success-utr");
  const driveCountdownEl = document.getElementById("drive-countdown");
  const openDriveBtn = document.getElementById("open-drive-btn");
  const successCloseBtn = document.getElementById("success-close-btn");

  const pendingBar = document.getElementById("pending-order-bar");
  const pendingLabel = document.getElementById("pending-order-label");
  const resumeOrderBtn = document.getElementById("resume-order-btn");
  const dismissOrderBtn = document.getElementById("dismiss-order-btn");

  let activeOrderId = null;
  let activeProductId = "science-shorts";
  let activeUpiValue = null;
  let pollTimer = null;
  let expiryTimer = null;
  let redirectTimer = null;
  let isCheckingStatus = false;

  // Ensure all sample & bundle videos autoplay muted in loop
  document.querySelectorAll(".sample-video, .bundle-video").forEach((video) => {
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

  function saveActiveOrder(orderId, productId) {
    try {
      if (orderId) {
        localStorage.setItem(
          STORAGE_ORDER_KEY,
          JSON.stringify({ orderId, productId })
        );
      }
    } catch {
      // Ignore storage errors
    }
  }

  function getSavedOrder() {
    try {
      const raw = localStorage.getItem(STORAGE_ORDER_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.orderId) {
        return {
          orderId: parsed.orderId,
          productId: parsed.productId || "science-shorts",
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  function clearSavedOrder() {
    try {
      localStorage.removeItem(STORAGE_ORDER_KEY);
    } catch {
      // Ignore storage errors
    }
    if (pendingBar) pendingBar.hidden = true;
  }

  function showPendingBar(order) {
    if (!pendingBar || !order) return;
    const product = getProductConfig(order.productId);
    if (pendingLabel) {
      pendingLabel.textContent = `Pending ₹${product.amount} order (${order.orderId.slice(0, 10)}…)`;
    }
    pendingBar.hidden = false;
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

  function updateStepper(stage) {
    const order = ["create", "pay", "unlock"];
    const targetIdx = order.indexOf(stage);
    stepperItems.forEach((item) => {
      const idx = order.indexOf(item.dataset.step);
      item.classList.toggle("is-active", idx === targetIdx);
      item.classList.toggle("is-done", idx < targetIdx);
    });
  }

  function showView(viewName) {
    loadingView.hidden = viewName !== "loading";
    paymentView.hidden = viewName !== "payment";
    errorView.hidden = viewName !== "error";
    successView.hidden = viewName !== "success";
    if (viewName === "loading") updateStepper("create");
    else if (viewName === "payment") updateStepper("pay");
    else if (viewName === "success") updateStepper("unlock");
    modal.scrollTop = 0;
  }

  function applyProductToModal(productId) {
    const product = getProductConfig(productId);
    if (loadingProductEl) loadingProductEl.textContent = product.name;
    if (paymentProductEl) paymentProductEl.textContent = product.name;
    if (successProductEl) successProductEl.textContent = product.name;
    if (loadingSubtitleEl) {
      loadingSubtitleEl.textContent = `Generating your live ₹${product.amount} FamPay QR code and payment session.`;
    }
    if (discountOffEl) discountOffEl.textContent = product.discountLabel;
    if (discountWasEl) discountWasEl.textContent = `₹${product.originalAmount}`;
    if (qrImgEl) qrImgEl.alt = `Scan to pay ₹${product.amount}`;
  }

  function renderSuccessPackList(product) {
    if (!successPackListEl) return;
    successPackListEl.replaceChildren();
    product.packItems.forEach((item) => {
      const li = document.createElement("li");
      li.className = "success-pack-item";

      const fileSpan = document.createElement("span");
      fileSpan.className = "success-pack-file";
      fileSpan.textContent = item.file;

      const descSpan = document.createElement("span");
      descSpan.className = "success-pack-desc";
      descSpan.textContent = item.desc;

      li.appendChild(fileSpan);
      li.appendChild(descSpan);
      successPackListEl.appendChild(li);
    });
  }

  function showErrorState(title, message) {
    clearAllTimers();
    clearSavedOrder();
    activeOrderId = null;
    errorTitleEl.textContent = title;
    errorMsgEl.textContent = message;
    showView("error");
  }

  function showVerifiedSuccess(orderId, utr, driveUrl, productId) {
    clearAllTimers();
    clearSavedOrder();
    activeOrderId = null;

    const product = getProductConfig(productId || activeProductId);
    const targetDriveUrl = driveUrl || product.driveUrl;
    applyProductToModal(product.id);
    renderSuccessPackList(product);
    successOrderIdEl.textContent = orderId || "—";
    successUtrEl.textContent = utr || "Verified";
    openDriveBtn.href = targetDriveUrl;
    openDriveBtn.textContent = product.ctaText;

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

  function startExpiryCountdown(expiresAt, productId) {
    if (!expiresAt) {
      expiryEl.textContent = "10:00";
      return;
    }

    const expiryMs = new Date(expiresAt).getTime();
    if (!Number.isFinite(expiryMs)) {
      expiryEl.textContent = "10:00";
      return;
    }

    const product = getProductConfig(productId);

    function tick() {
      const remainingSec = Math.max(0, Math.floor((expiryMs - Date.now()) / 1000));
      const mins = String(Math.floor(remainingSec / 60)).padStart(2, "0");
      const secs = String(remainingSec % 60).padStart(2, "0");
      expiryEl.textContent = `${mins}:${secs}`;

      if (remainingSec <= 0) {
        showErrorState(
          "Order Expired",
          `This payment session has expired. Generate a fresh ₹${product.amount} order to continue.`
        );
      }
    }

    tick();
    expiryTimer = setInterval(tick, 1000);
  }

  async function checkOrderStatus(orderId, productId, isManual = false) {
    const resolvedProductId = productId || activeProductId;
    if (!orderId || isCheckingStatus) return;
    isCheckingStatus = true;

    if (isManual && verifyNowBtn) {
      verifyNowBtn.disabled = true;
      verifyNowBtn.textContent = "Checking Payment...";
    }
    if (waitingStatusTextEl && isManual) {
      waitingStatusTextEl.textContent = "Checking payment status now...";
    }

    try {
      const res = await fetch(
        `/api/pay/status?order_id=${encodeURIComponent(
          orderId
        )}&product=${encodeURIComponent(resolvedProductId)}`
      );
      const data = await res.json();
      if (data.verified === true) {
        showVerifiedSuccess(
          data.order_id || orderId,
          data.utr,
          data.drive_url,
          resolvedProductId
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
        return;
      }
      if (waitingStatusTextEl) {
        const nowTime = new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        });
        waitingStatusTextEl.textContent = `Awaiting confirmation • Last checked ${nowTime}`;
      }
    } catch {
      if (waitingStatusTextEl) {
        waitingStatusTextEl.textContent = "Reconnecting • Checking automatically every 3s...";
      }
    } finally {
      isCheckingStatus = false;
      if (verifyNowBtn) {
        verifyNowBtn.disabled = false;
        verifyNowBtn.textContent = "I've Paid — Check Status Now";
      }
    }
  }

  function startStatusPolling(orderId, productId) {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(() => {
      if (modal.hidden || activeOrderId !== orderId) {
        clearAllTimers();
        return;
      }
      checkOrderStatus(orderId, productId, false);
    }, 3000);
  }

  async function createPayZapiOrder(productId) {
    const resolvedProductId = productId || activeProductId || "science-shorts";
    activeProductId = resolvedProductId;
    const product = getProductConfig(resolvedProductId);

    clearAllTimers();
    clearSavedOrder();
    activeOrderId = null;
    activeUpiValue = null;
    if (upiCopyRowEl) upiCopyRowEl.hidden = true;
    applyProductToModal(resolvedProductId);
    showView("loading");

    const createUrl = "/api/pay/create";
    try {
      const res = await fetch(createUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product: resolvedProductId }),
      });

      const rawText = await res.text();
      let data = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        const msg = `Invalid JSON response (HTTP ${res.status}) from ${createUrl}.`;
        showErrorState(`Server Error (HTTP ${res.status})`, msg);
        return;
      }

      if (!res.ok || !data.ok || !data.order_id) {
        const msg = data.error || `HTTP ${res.status} from ${createUrl}`;
        showErrorState(`Order Error (HTTP ${res.status})`, msg);
        return;
      }

      activeOrderId = data.order_id;
      saveActiveOrder(data.order_id, resolvedProductId);

      const payableNum = Number(
        data.payable_amount ?? data.amount ?? product.amount
      );
      amountEl.textContent = `₹${
        Number.isFinite(payableNum) ? payableNum.toFixed(2) : product.amount.toFixed(2)
      }`;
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

      activeUpiValue = data.upi_id || data.upi_link || null;
      if (activeUpiValue && upiCopyRowEl && upiIdTextEl) {
        upiIdTextEl.textContent = data.upi_id || "UPI Payment Link";
        upiCopyRowEl.hidden = false;
      }

      if (data.payment_url) {
        hostedLinkEl.href = data.payment_url;
        hostedLinkEl.hidden = false;
      } else {
        hostedLinkEl.hidden = true;
      }

      if (waitingStatusTextEl) {
        waitingStatusTextEl.textContent = "Checking automatically every 3s...";
      }

      showView("payment");
      startExpiryCountdown(data.expires_at, resolvedProductId);
      startStatusPolling(data.order_id, resolvedProductId);
    } catch (err) {
      const detail = err?.message || String(err);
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
    if (activeOrderId) {
      checkOrderStatus(activeOrderId, activeProductId, false);
      return;
    }
    const saved = getSavedOrder();
    if (saved) {
      activeProductId = saved.productId;
      checkOrderStatus(saved.orderId, saved.productId, false);
    }
  }

  document.addEventListener("visibilitychange", handleTabReturn);
  window.addEventListener("focus", handleTabReturn);

  function openModal(productId) {
    if (pendingBar) pendingBar.hidden = true;
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    closeBtn.focus();
    createPayZapiOrder(productId);
  }

  function closeModal() {
    clearAllTimers();
    const saved = getSavedOrder();
    activeOrderId = null;
    modal.hidden = true;
    document.body.style.overflow = "";
    if (saved) showPendingBar(saved);
  }

  openBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const productId = btn.dataset.product || "science-shorts";
      openModal(productId);
    });
  });

  if (copyUpiBtn) {
    copyUpiBtn.addEventListener("click", async () => {
      if (!activeUpiValue) return;
      try {
        await navigator.clipboard.writeText(activeUpiValue);
        copyUpiBtn.textContent = "Copied!";
        setTimeout(() => {
          copyUpiBtn.textContent = "Copy UPI";
        }, 1800);
      } catch {
        copyUpiBtn.textContent = "Copy failed";
      }
    });
  }

  if (verifyNowBtn) {
    verifyNowBtn.addEventListener("click", () => {
      if (activeOrderId) {
        checkOrderStatus(activeOrderId, activeProductId, true);
      }
    });
  }

  if (resumeOrderBtn) {
    resumeOrderBtn.addEventListener("click", () => {
      const saved = getSavedOrder();
      if (!saved) return;
      activeProductId = saved.productId;
      activeOrderId = saved.orderId;
      checkOrderStatus(saved.orderId, saved.productId, true);
    });
  }

  if (dismissOrderBtn) {
    dismissOrderBtn.addEventListener("click", () => {
      clearSavedOrder();
    });
  }

  closeBtn.addEventListener("click", closeModal);
  errorCloseBtn.addEventListener("click", closeModal);
  successCloseBtn.addEventListener("click", closeModal);
  retryBtn.addEventListener("click", () => createPayZapiOrder(activeProductId));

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

  // If user returns to the site with a pending order in localStorage, show resume bar & check
  const savedOrder = getSavedOrder();
  if (savedOrder) {
    activeProductId = savedOrder.productId;
    showPendingBar(savedOrder);
    checkOrderStatus(savedOrder.orderId, savedOrder.productId, false);
  }
})();

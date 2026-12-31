(() => {
  const PRODUCTS = {
    "science-shorts": {
      id: "science-shorts",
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

  const modal = document.getElementById("checkout-modal");
  const modalCard = document.getElementById("checkout-modal-card");
  const closeBtn = document.getElementById("close-checkout-btn");
  const openBtns = document.querySelectorAll(".open-checkout-btn");

  const loadingView = document.getElementById("checkout-loading");
  const loadingSubtitleEl = document.getElementById("checkout-loading-subtitle");
  const paymentView = document.getElementById("checkout-payment");
  const errorView = document.getElementById("checkout-error");
  const successView = document.getElementById("checkout-success-screen");

  const discountOffEl = document.getElementById("modal-discount-off");
  const discountWasEl = document.getElementById("modal-discount-was");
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

  const successPackListEl = document.getElementById("success-pack-list");
  const successOrderIdEl = document.getElementById("success-order-id");
  const successUtrEl = document.getElementById("success-utr");
  const driveCountdownEl = document.getElementById("drive-countdown");
  const openDriveBtn = document.getElementById("open-drive-btn");
  const successCloseBtn = document.getElementById("success-close-btn");

  let activeOrderId = null;
  let activeProductId = "science-shorts";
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
      // Ignore storage errors in restricted browsing modes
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

  function applyProductToModal(productId) {
    const product = getProductConfig(productId);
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

  async function checkOrderStatus(orderId, productId) {
    const resolvedProductId = productId || activeProductId;
    if (!orderId || isCheckingStatus) return;
    isCheckingStatus = true;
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
      }
    } catch {
      // Keep polling on transient network error
    } finally {
      isCheckingStatus = false;
    }
  }

  function startStatusPolling(orderId, productId) {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(() => {
      if (modal.hidden || activeOrderId !== orderId) {
        clearAllTimers();
        return;
      }
      checkOrderStatus(orderId, productId);
    }, 3000);
  }

  async function createPayZapiOrder(productId) {
    const resolvedProductId = productId || activeProductId || "science-shorts";
    activeProductId = resolvedProductId;
    const product = getProductConfig(resolvedProductId);

    clearAllTimers();
    clearSavedOrder();
    activeOrderId = null;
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

      if (data.payment_url) {
        hostedLinkEl.href = data.payment_url;
        hostedLinkEl.hidden = false;
        window.open(data.payment_url, "_blank", "noopener,noreferrer");
      } else {
        hostedLinkEl.hidden = true;
      }

      showView("payment");
      startExpiryCountdown(data.expires_at, resolvedProductId);
      startStatusPolling(data.order_id, resolvedProductId);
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
    if (activeOrderId) {
      checkOrderStatus(activeOrderId, activeProductId);
      return;
    }
    const saved = getSavedOrder();
    if (saved) {
      activeProductId = saved.productId;
      checkOrderStatus(saved.orderId, saved.productId);
    }
  }

  document.addEventListener("visibilitychange", handleTabReturn);
  window.addEventListener("focus", handleTabReturn);

  function openModal(productId) {
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    closeBtn.focus();
    createPayZapiOrder(productId);
  }

  function closeModal() {
    clearAllTimers();
    activeOrderId = null;
    modal.hidden = true;
    document.body.style.overflow = "";
  }

  openBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const productId = btn.dataset.product || "science-shorts";
      openModal(productId);
    });
  });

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

  // If user returns to the site with a pending order in localStorage, check immediately
  const savedOrder = getSavedOrder();
  if (savedOrder) {
    activeProductId = savedOrder.productId;
    checkOrderStatus(savedOrder.orderId, savedOrder.productId);
  }
})();

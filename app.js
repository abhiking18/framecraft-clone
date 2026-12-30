(() => {
  const modal = document.getElementById("checkout-modal");
  const modalCard = document.getElementById("checkout-modal-card");
  const closeBtn = document.getElementById("close-checkout-btn");
  const openBtns = document.querySelectorAll(".open-checkout-btn");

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
  const proofSuccess = document.getElementById("proof-success");
  const successUtr = document.getElementById("success-utr");
  const successContact = document.getElementById("success-contact");

  let selectedFile = null;
  let copyTimer = null;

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

  // Modal open / close
  function openModal() {
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    closeBtn.focus();
  }

  function closeModal() {
    modal.hidden = true;
    document.body.style.overflow = "";
  }

  openBtns.forEach((btn) => {
    btn.addEventListener("click", openModal);
  });

  closeBtn.addEventListener("click", closeModal);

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

  contactInput.addEventListener("input", () => {
    proofSuccess.hidden = true;
    updateSubmitState();
  });

  utrInput.addEventListener("input", () => {
    const digitsOnly = utrInput.value.replace(/\D/g, "").slice(0, 12);
    if (utrInput.value !== digitsOnly) {
      utrInput.value = digitsOnly;
    }
    utrCounter.textContent = `${digitsOnly.length}/12`;
    proofSuccess.hidden = true;
    updateSubmitState();
  });

  uploadTriggerBtn.addEventListener("click", () => {
    fileInput.click();
  });

  fileInput.addEventListener("change", () => {
    uploadError.hidden = true;
    uploadError.textContent = "";
    proofSuccess.hidden = true;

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

  proofForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (submitBtn.disabled) return;

    successContact.textContent = contactInput.value.trim();
    successUtr.textContent = utrInput.value.trim();
    proofSuccess.hidden = false;
    submitBtn.textContent = "Proof Submitted ✓";
    submitBtn.disabled = true;
  });
})();

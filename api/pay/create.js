const { URL } = require("node:url");
const { getProduct } = require("./_products");

const UPSTREAM_TIMEOUT_MS = 12000;

function extractUpiFromQrUrl(qrImageUrl) {
  if (!qrImageUrl || typeof qrImageUrl !== "string") return null;
  try {
    const parsed = new URL(qrImageUrl);
    const textParam = parsed.searchParams.get("text");
    if (textParam && textParam.startsWith("upi://")) {
      return textParam;
    }
  } catch {
    return null;
  }
  return null;
}

function extractUpiId(upiLink) {
  if (!upiLink || typeof upiLink !== "string") return null;
  try {
    const parsed = new URL(upiLink);
    return parsed.searchParams.get("pa") || null;
  } catch {
    return null;
  }
}

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST" && req.method !== "GET") {
    return res.status(405).json({ ok: false, error: "Method Not Allowed" });
  }

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      body = {};
    }
  }

  const requestedProduct = String(
    body?.product || req.query?.product || "science-shorts"
  ).trim();
  const product = getProduct(requestedProduct);

  const apiKey =
    process.env.PAYZAPI_API_KEY || "fam_live_92ca12bca57e17c44157f343f3017773";

  const baseUrl = (
    process.env.PAYZAPI_BASE_URL || "https://payzapi.in/api/v1"
  ).replace(/\/+$/, "");
  const amount = product.amount;
  const driveUrl = product.driveUrl;

  try {
    const getUrl = `${baseUrl}/fampay/create?amount=${encodeURIComponent(
      amount
    )}&api_key=${encodeURIComponent(apiKey)}&redirect_url=${encodeURIComponent(
      driveUrl
    )}`;

    let upstream = await fetchWithTimeout(getUrl, {
      method: "GET",
      headers: {
        "x-api-key": apiKey,
        Accept: "application/json",
      },
    });

    let rawText = await upstream.text();
    let d = {};
    try {
      d = rawText ? JSON.parse(rawText) : {};
    } catch {
      d = {};
    }

    // Fallback to POST /create with redirect_url if GET fails or omits order_id
    if (!upstream.ok || d.ok === false || !d.order_id) {
      upstream = await fetchWithTimeout(`${baseUrl}/create`, {
        method: "POST",
        headers: {
          "x-api-key": apiKey,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          amount,
          payment_provider: "fampay",
          redirect_url: driveUrl,
        }),
      });

      rawText = await upstream.text();
      try {
        d = rawText ? JSON.parse(rawText) : {};
      } catch {
        return res.status(502).json({
          ok: false,
          retryable: true,
          error: `Payment gateway returned an invalid response (HTTP ${upstream.status}).`,
        });
      }
    }

    if (!upstream.ok || d.ok === false || !d.order_id) {
      return res.status(upstream.status >= 400 ? upstream.status : 502).json({
        ok: false,
        retryable: true,
        error: d.error || d.message || "Failed to create PayZapi order.",
      });
    }

    const qrData = d.qr_data || d.qr_image_url || d.qr_url || null;
    const upiLink =
      d.upi_link || d.upi_intent || extractUpiFromQrUrl(qrData) || null;
    const upiId = d.upi_id || extractUpiId(upiLink) || null;

    return res.status(200).json({
      ok: true,
      product_id: product.id,
      product_name: product.name,
      order_id: d.order_id,
      payment_url: d.payment_url || null,
      upi_link: upiLink,
      upi_id: upiId,
      qr_data: qrData,
      payable_amount: Number(d.payable_amount ?? d.amount ?? amount),
      original_amount: product.originalAmount,
      expires_at: d.expires_at || null,
    });
  } catch (err) {
    const isTimeout = err?.name === "AbortError";
    return res.status(isTimeout ? 504 : 500).json({
      ok: false,
      retryable: true,
      error: isTimeout
        ? "Payment gateway timed out. Please try again."
        : err.message || "Failed to connect to PayZapi.",
    });
  }
};

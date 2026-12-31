const { getProduct } = require("./_products");

const UPSTREAM_TIMEOUT_MS = 10000;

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

  if (req.method !== "GET") {
    return res.status(405).json({ ok: false, error: "Method Not Allowed" });
  }

  const apiKey =
    process.env.PAYZAPI_API_KEY || "fam_live_92ca12bca57e17c44157f343f3017773";

  const orderId = String(req.query?.order_id || "").trim();
  if (!orderId) {
    return res.status(400).json({
      ok: false,
      verified: false,
      error: "order_id query parameter is required.",
    });
  }

  const requestedProduct = String(
    req.query?.product || "science-shorts"
  ).trim();
  const product = getProduct(requestedProduct);

  const baseUrl = (
    process.env.PAYZAPI_BASE_URL || "https://payzapi.in/api/v1"
  ).replace(/\/+$/, "");
  const driveUrl = product.driveUrl;

  try {
    const checkUrl = `${baseUrl}/check?order_id=${encodeURIComponent(
      orderId
    )}&api_key=${encodeURIComponent(apiKey)}`;

    const checkRes = await fetchWithTimeout(checkUrl, {
      method: "GET",
      headers: {
        "x-api-key": apiKey,
        Accept: "application/json",
      },
    });

    const checkText = await checkRes.text();
    let c = {};
    try {
      c = checkText ? JSON.parse(checkText) : {};
    } catch {
      return res.status(502).json({
        ok: false,
        verified: false,
        retryable: true,
        order_id: orderId,
        error: `Invalid response from PayZapi check (HTTP ${checkRes.status})`,
      });
    }

    if (!checkRes.ok || c.ok === false) {
      return res.status(checkRes.status >= 400 ? checkRes.status : 502).json({
        ok: false,
        verified: false,
        retryable: true,
        order_id: orderId,
        status: c.status || "error",
        error: c.error || c.message || "Failed to check order status.",
      });
    }

    const statusLower = String(c.status || "").toLowerCase();
    const looksSettled = statusLower === "completed" || statusLower === "paid";

    if (looksSettled) {
      const verifyUrl = `${baseUrl}/verify?order_id=${encodeURIComponent(
        orderId
      )}&api_key=${encodeURIComponent(apiKey)}`;

      const verifyRes = await fetchWithTimeout(verifyUrl, {
        method: "GET",
        headers: {
          "x-api-key": apiKey,
          Accept: "application/json",
        },
      });

      const verifyText = await verifyRes.text();
      let v = {};
      try {
        v = verifyText ? JSON.parse(verifyText) : {};
      } catch {
        v = {};
      }

      const vStatus = String(v.status || c.status || "").toLowerCase();
      const verifyPassed =
        verifyRes.ok &&
        (v.verified === true ||
          v.ok === true ||
          vStatus === "completed" ||
          vStatus === "paid");

      if (verifyPassed) {
        return res.status(200).json({
          ok: true,
          verified: true,
          product_id: product.id,
          product_name: product.name,
          order_id: v.order_id || c.order_id || orderId,
          status: v.status || c.status || "completed",
          utr: v.utr || c.utr || null,
          drive_url: driveUrl,
        });
      }
    }

    return res.status(200).json({
      ok: true,
      verified: false,
      product_id: product.id,
      order_id: c.order_id || orderId,
      status: c.status || "pending",
      utr: c.utr || null,
    });
  } catch (err) {
    const isTimeout = err?.name === "AbortError";
    return res.status(isTimeout ? 504 : 500).json({
      ok: false,
      verified: false,
      retryable: true,
      order_id: orderId,
      error: isTimeout
        ? "Verification timed out. Retrying..."
        : err.message || "Failed to verify PayZapi order.",
    });
  }
};

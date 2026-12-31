const { getProduct } = require("./_products");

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

    const checkRes = await fetch(checkUrl, {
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
        order_id: orderId,
        error: `Invalid response from PayZapi check (HTTP ${checkRes.status})`,
      });
    }

    if (!checkRes.ok || c.ok === false) {
      return res.status(checkRes.status >= 400 ? checkRes.status : 502).json({
        ok: false,
        verified: false,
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

      const verifyRes = await fetch(verifyUrl, {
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
      order_id: c.order_id || orderId,
      status: c.status || "pending",
      utr: c.utr || null,
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      verified: false,
      order_id: orderId,
      error: err.message || "Failed to verify PayZapi order.",
    });
  }
};

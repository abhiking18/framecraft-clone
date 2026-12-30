const { URL } = require("node:url");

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

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST" && req.method !== "GET") {
    return res.status(405).json({ ok: false, error: "Method Not Allowed" });
  }

  const apiKey = process.env.PAYZAPI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      ok: false,
      error: "PAYZAPI_API_KEY is not configured in environment variables.",
    });
  }

  const baseUrl = (
    process.env.PAYZAPI_BASE_URL || "https://payzapi.in/api/v1"
  ).replace(/\/+$/, "");
  const amount = Number(process.env.PRODUCT_AMOUNT || 1);

  try {
    const targetUrl = `${baseUrl}/fampay/create?amount=${encodeURIComponent(
      amount
    )}&api_key=${encodeURIComponent(apiKey)}`;

    const upstream = await fetch(targetUrl, {
      method: "GET",
      headers: {
        "x-api-key": apiKey,
        Accept: "application/json",
      },
    });

    const rawText = await upstream.text();
    let d = {};
    try {
      d = rawText ? JSON.parse(rawText) : {};
    } catch {
      return res.status(502).json({
        ok: false,
        error: `Invalid response from PayZapi (HTTP ${upstream.status})`,
      });
    }

    if (!upstream.ok || d.ok === false || !d.order_id) {
      return res.status(upstream.status >= 400 ? upstream.status : 502).json({
        ok: false,
        error: d.error || d.message || "Failed to create PayZapi order.",
      });
    }

    const qrData = d.qr_data || d.qr_image_url || d.qr_url || null;
    const upiLink =
      d.upi_link || d.upi_intent || extractUpiFromQrUrl(qrData) || null;

    return res.status(200).json({
      ok: true,
      order_id: d.order_id,
      payment_url: d.payment_url || null,
      upi_link: upiLink,
      qr_data: qrData,
      payable_amount: Number(d.payable_amount ?? d.amount ?? amount),
      expires_at: d.expires_at || null,
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err.message || "Failed to connect to PayZapi.",
    });
  }
};

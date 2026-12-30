const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { URL } = require("node:url");

const ROOT_DIR = __dirname;

function loadEnv() {
  const envPath = path.join(ROOT_DIR, ".env");
  if (!fs.existsSync(envPath)) return;
  if (typeof process.loadEnvFile === "function") {
    process.loadEnvFile(envPath);
    return;
  }
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, "");
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnv();

const PORT = Number(process.env.PORT) || 3000;
const PAYZAPI_API_KEY = process.env.PAYZAPI_API_KEY || "";
const PAYZAPI_BASE_URL = (
  process.env.PAYZAPI_BASE_URL || "https://payzapi.in/api/v1"
).replace(/\/+$/, "");
const PRODUCT_AMOUNT = Number(process.env.PRODUCT_AMOUNT) || 69;
const DRIVE_PACK_URL =
  process.env.DRIVE_PACK_URL ||
  "https://drive.google.com/drive/folders/1DqZUKFppyFybNnCZoedPv1bFt3cSe20b";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".json": "application/json; charset=utf-8",
};

const ALLOWED_STATIC_FILES = new Set([
  "/index.html",
  "/styles.css",
  "/app.js",
  "/assets/hero-banner.png",
  "/videos/sample-1.mp4",
  "/videos/sample-2.mp4",
  "/videos/sample-3.mp4",
]);

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  res.end(JSON.stringify(payload));
}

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

async function fetchPayZapi(method, endpointPath, bodyObj) {
  if (!PAYZAPI_API_KEY) {
    return {
      ok: false,
      status: 500,
      data: { ok: false, error: "PAYZAPI_API_KEY is not configured on the server." },
    };
  }

  const targetUrl = `${PAYZAPI_BASE_URL}${endpointPath}`;
  const headers = {
    "x-api-key": PAYZAPI_API_KEY,
    Accept: "application/json",
  };
  const options = { method, headers };

  if (bodyObj !== undefined) {
    headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(bodyObj);
  }

  const response = await fetch(targetUrl, options);
  const text = await response.text();
  let parsed = {};
  try {
    parsed = text ? JSON.parse(text) : {};
  } catch {
    parsed = { ok: false, error: text || "Invalid JSON from PayZapi" };
  }

  return {
    ok: response.ok && parsed.ok !== false && !parsed.error,
    status: response.status,
    data: parsed,
  };
}

function serveStaticFile(req, res, pathname) {
  const target = pathname === "/" ? "/index.html" : pathname;
  if (!ALLOWED_STATIC_FILES.has(target)) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
    return;
  }

  const filePath = path.join(ROOT_DIR, target.slice(1));
  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";
    const range = req.headers.range;

    if (range && ext === ".mp4") {
      const [startStr, endStr] = range.replace(/bytes=/, "").split("-");
      const start = parseInt(startStr, 10) || 0;
      const end = endStr ? parseInt(endStr, 10) : stats.size - 1;
      const chunkSize = end - start + 1;

      res.writeHead(206, {
        "Content-Range": `bytes ${start}-${end}/${stats.size}`,
        "Accept-Ranges": "bytes",
        "Content-Length": chunkSize,
        "Content-Type": contentType,
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }

    res.writeHead(200, {
      "Content-Length": stats.size,
      "Content-Type": contentType,
      "Accept-Ranges": "bytes",
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const parsedUrl = new URL(
      req.url,
      `http://${req.headers.host || "localhost"}`
    );
    const pathname = parsedUrl.pathname;

    if (req.method === "OPTIONS" && pathname.startsWith("/api/")) {
      res.writeHead(204, {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
      });
      res.end();
      return;
    }

    // 1. POST /api/pay/create
    if (req.method === "POST" && pathname === "/api/pay/create") {
      const getPath = `/fampay/create?amount=${encodeURIComponent(
        PRODUCT_AMOUNT
      )}&api_key=${encodeURIComponent(PAYZAPI_API_KEY)}`;

      let upstream = await fetchPayZapi("GET", getPath);
      if (!upstream.ok || !upstream.data?.order_id) {
        console.warn(
          "[PayZapi GET /fampay/create] fallback to POST /create:",
          upstream.status,
          upstream.data
        );
        upstream = await fetchPayZapi("POST", "/create", {
          amount: PRODUCT_AMOUNT,
          payment_provider: "fampay",
        });
      }

      const d = upstream.data || {};
      console.log(
        `[PayZapi create] HTTP ${upstream.status} keys:`,
        Object.keys(d)
      );

      if (!upstream.ok || !d.order_id) {
        return sendJson(res, upstream.status >= 400 ? upstream.status : 502, {
          ok: false,
          upstream_status: upstream.status,
          error:
            d.error ||
            d.message ||
            "Unable to create PayZapi FamPay order. Please try again.",
        });
      }

      const qrData = d.qr_data || d.qr_image_url || d.qr_url || null;
      const upiLink =
        d.upi_link || d.upi_intent || extractUpiFromQrUrl(qrData) || null;

      return sendJson(res, 200, {
        ok: true,
        order_id: d.order_id,
        amount: Number(d.amount ?? PRODUCT_AMOUNT),
        payable_amount: Number(d.payable_amount ?? d.amount ?? PRODUCT_AMOUNT),
        status: d.status || "pending",
        upi_link: upiLink,
        payment_url: d.payment_url || null,
        qr_data: qrData,
        receiving_upi: d.receiving_upi || d.fampay_upi || null,
        expires_at: d.expires_at || null,
      });
    }

    // 2. GET /api/pay/status?order_id=<ORDER_ID>
    if (req.method === "GET" && pathname === "/api/pay/status") {
      const orderId = (parsedUrl.searchParams.get("order_id") || "").trim();
      if (!orderId) {
        return sendJson(res, 400, {
          ok: false,
          verified: false,
          error: "order_id query parameter is required",
        });
      }

      const checkPath = `/check?order_id=${encodeURIComponent(
        orderId
      )}&api_key=${encodeURIComponent(PAYZAPI_API_KEY)}`;
      const checkRes = await fetchPayZapi("GET", checkPath);
      const c = checkRes.data || {};
      console.log(
        `[PayZapi check] order=${orderId} HTTP ${checkRes.status} status=${c.status} keys:`,
        Object.keys(c)
      );

      if (!checkRes.ok) {
        return sendJson(res, checkRes.status >= 400 ? checkRes.status : 502, {
          ok: false,
          verified: false,
          order_id: orderId,
          upstream_status: checkRes.status,
          status: c.status || "error",
          error: c.error || c.message || "Failed to check order status",
        });
      }

      const statusLower = String(c.status || "").toLowerCase();
      const looksSettled =
        statusLower === "completed" || statusLower === "paid";

      if (looksSettled) {
        const verifyPath = `/verify?order_id=${encodeURIComponent(
          orderId
        )}&api_key=${encodeURIComponent(PAYZAPI_API_KEY)}`;
        const verifyRes = await fetchPayZapi("GET", verifyPath);
        const v = verifyRes.data || {};
        console.log(
          `[PayZapi verify] order=${orderId} HTTP ${verifyRes.status} keys:`,
          Object.keys(v)
        );
        const vStatus = String(v.status || c.status || "").toLowerCase();
        const verifyPassed =
          verifyRes.ok &&
          (v.verified === true ||
            v.ok === true ||
            vStatus === "completed" ||
            vStatus === "paid");

        if (verifyPassed) {
          return sendJson(res, 200, {
            ok: true,
            verified: true,
            order_id: v.order_id || c.order_id || orderId,
            status: v.status || c.status || "completed",
            amount: v.amount ?? c.amount ?? PRODUCT_AMOUNT,
            utr: v.utr || c.utr || null,
            paid_at: v.paid_at || c.paid_at || null,
            drive_url: DRIVE_PACK_URL,
          });
        }
      }

      return sendJson(res, 200, {
        ok: true,
        verified: false,
        order_id: c.order_id || orderId,
        status: c.status || "pending",
        amount: c.amount ?? PRODUCT_AMOUNT,
        utr: c.utr || null,
        paid_at: c.paid_at || null,
      });
    }

    // Static assets (strictly allowlisted)
    if (req.method === "GET" || req.method === "HEAD") {
      return serveStaticFile(req, res, pathname);
    }

    sendJson(res, 405, { ok: false, error: "Method Not Allowed" });
  } catch (err) {
    console.error("Server error:", err);
    sendJson(res, 500, { ok: false, error: err.message || "Internal server error" });
  }
});

server.listen(PORT, () => {
  console.log(`FRAMECRAFT PayZapi server running at http://localhost:${PORT}`);
});

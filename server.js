const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { URL } = require("node:url");

const ROOT_DIR = __dirname;

// Load .env into process.env (server-side only)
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
const FAMAPP_API_KEY = process.env.FAMAPP_API_KEY || "";
const FAMAPP_API_BASE_URL = (
  process.env.FAMAPP_API_BASE_URL || "https://famapp.nobelots.cv"
).replace(/\/+$/, "");
const FAMAPP_CREATE_PATH = process.env.FAMAPP_CREATE_PATH || "/api/invoices";
const FAMAPP_STATUS_PATH =
  process.env.FAMAPP_STATUS_PATH || "/api/invoices/{orderId}";
const FAMAPP_CANCEL_PATH =
  process.env.FAMAPP_CANCEL_PATH || "/api/invoices/{orderId}/cancel";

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
  "/assets/upi-qr.png",
  "/videos/sample-1.mp4",
  "/videos/sample-2.mp4",
  "/videos/sample-3.mp4",
]);

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 64) {
        reject(new Error("Payload too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

async function callFamApp(method, endpointPath, bodyObj) {
  if (!FAMAPP_API_KEY) {
    return {
      ok: false,
      status: 500,
      data: { error: "FAMAPP_API_KEY is not configured on the server." },
    };
  }

  const targetUrl = `${FAMAPP_API_BASE_URL}${endpointPath}`;
  const headers = {
    "x-api-key": FAMAPP_API_KEY,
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
    parsed = { message: text };
  }

  return {
    ok: response.ok,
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
    const parsedUrl = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    const pathname = parsedUrl.pathname;

    // 1. Create ₹69 order via FamApp backend proxy
    if (req.method === "POST" && pathname === "/api/orders/create") {
      const body = await readJsonBody(req);
      const customerName =
        typeof body.customerName === "string" ? body.customerName.trim().slice(0, 80) : "";

      const upstream = await callFamApp("POST", FAMAPP_CREATE_PATH, {
        amount: 69,
        description: "FRAMECRAFT 3D Science Shorts Skill Pack",
        ...(customerName ? { customer_name: customerName } : {}),
      });

      const payload = upstream.data?.data || upstream.data || {};
      const orderId = payload.invoice_id || payload.order_id || payload.transaction_id || null;
      const rawStatus = String(payload.status || "PENDING").toUpperCase();
      const paid = Boolean(payload.paid === true || rawStatus === "PAID");

      if (!upstream.ok || !orderId) {
        return sendJson(res, upstream.status || 502, {
          ok: false,
          error: payload.message || upstream.data?.message || "Failed to create ₹69 order",
        });
      }

      return sendJson(res, 200, {
        ok: true,
        orderId,
        amount: 69,
        paid,
        status: paid ? "PAID" : rawStatus,
        qrImage: payload.qr_image || payload.qr_url || null,
        upiUri: payload.upi_uri || payload.upi_intent || null,
        paymentUrl: payload.url || payload.checkout_url || null,
      });
    }

    // 2. Check ₹69 order status via FamApp backend proxy
    const statusMatch = pathname.match(/^\/api\/orders\/([^/]+)\/status$/);
    if (req.method === "GET" && statusMatch) {
      const orderId = decodeURIComponent(statusMatch[1]);
      const endpoint = FAMAPP_STATUS_PATH.replace(
        "{orderId}",
        encodeURIComponent(orderId)
      );
      const upstream = await callFamApp("GET", endpoint);
      const payload = upstream.data?.data || upstream.data || {};

      if (!upstream.ok) {
        return sendJson(res, upstream.status || 502, {
          ok: false,
          orderId,
          paid: false,
          status: "ERROR",
          error: payload.message || upstream.data?.message || "Failed to check order status",
        });
      }

      const rawStatus = String(payload.status || "PENDING").toUpperCase();
      const paid = Boolean(
        payload.paid === true ||
          rawStatus === "PAID" ||
          rawStatus === "VERIFIED" ||
          rawStatus === "SUCCESS"
      );

      return sendJson(res, 200, {
        ok: true,
        orderId,
        paid,
        status: paid ? "PAID" : rawStatus,
        utr: payload.utr || null,
      });
    }

    // 3. Cancel ₹69 order via FamApp backend proxy
    const cancelMatch = pathname.match(/^\/api\/orders\/([^/]+)\/cancel$/);
    if (req.method === "POST" && cancelMatch) {
      const orderId = decodeURIComponent(cancelMatch[1]);
      const endpoint = FAMAPP_CANCEL_PATH.replace(
        "{orderId}",
        encodeURIComponent(orderId)
      );
      const upstream = await callFamApp("POST", endpoint, {});
      const payload = upstream.data?.data || upstream.data || {};

      if (!upstream.ok) {
        return sendJson(res, upstream.status || 502, {
          ok: false,
          orderId,
          error: payload.message || upstream.data?.message || "Failed to cancel order",
        });
      }

      return sendJson(res, 200, {
        ok: true,
        orderId,
        status: "CANCELLED",
      });
    }

    // Static assets (strictly allowlisted, never serves .env or server.js)
    if (req.method === "GET" || req.method === "HEAD") {
      return serveStaticFile(req, res, pathname);
    }

    sendJson(res, 405, { ok: false, error: "Method Not Allowed" });
  } catch (err) {
    console.error("Server error:", err.message);
    sendJson(res, 500, { ok: false, error: "Internal server error" });
  }
});

server.listen(PORT, () => {
  console.log(`FRAMECRAFT server running at http://localhost:${PORT}`);
});

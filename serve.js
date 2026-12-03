/* =========================================================
   HPLC Sparepart Dashboard - static file server
   ---------------------------------------------------------
   A small dependency-free Node server that is safer than
   `python -m http.server` behind a tunnel:

   - HTTP/1.1 keep-alive (no connection churn under bursts)
   - large listen backlog, so parallel asset requests are not dropped
   - Cache-Control: no-store for HTML, no-cache for assets,
     so a stale page can never pair with missing scripts
   - correct MIME types for .js, .css, .woff2, .svg, .png

   Usage:
     node serve.js            (http://127.0.0.1:8123)
     node serve.js 9000       (custom port)
     HOST=0.0.0.0 node serve.js
   ========================================================= */
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");

const ROOT = __dirname;
const PORT = Number(process.argv[2] || process.env.PORT || 8123);
const HOST = process.env.HOST || "127.0.0.1";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".htm": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/plain; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".pdf": "application/pdf",
  ".csv": "text/csv; charset=utf-8",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
};

function cacheHeader(ext) {
  if (ext === ".html" || ext === ".htm") return "no-store, must-revalidate";
  return "no-cache";
}

function send(res, status, body, headers) {
  const payload = Buffer.isBuffer(body) ? body : Buffer.from(String(body), "utf8");
  res.writeHead(status, Object.assign({
    "Content-Type": "text/plain; charset=utf-8",
    "Content-Length": payload.length,
    "Cache-Control": "no-store"
  }, headers || {}));
  if (res.req && res.req.method === "HEAD") res.end();
  else res.end(payload);
}

function resolveTarget(rawPath) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(rawPath, "http://localhost").pathname);
  } catch (err) {
    return null;
  }
  if (pathname.indexOf("\0") > -1) return null;
  if (pathname.endsWith("/")) pathname += "index.html";

  const absolute = path.normalize(path.join(ROOT, pathname));
  const rootWithSep = ROOT.endsWith(path.sep) ? ROOT : ROOT + path.sep;
  if (absolute !== ROOT && !absolute.startsWith(rootWithSep)) return null;
  return absolute;
}

const server = http.createServer((req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    send(res, 405, "Method not allowed", { Allow: "GET, HEAD" });
    return;
  }

  const filePath = resolveTarget(req.url || "/");
  if (!filePath) {
    send(res, 400, "Bad request");
    return;
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      send(res, 404, "Not found: " + (req.url || "/"));
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const headers = {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Content-Length": stat.size,
      "Cache-Control": cacheHeader(ext),
      "X-Content-Type-Options": "nosniff"
    };

    if (req.method === "HEAD") {
      res.writeHead(200, headers);
      res.end();
      return;
    }

    res.writeHead(200, headers);
    const stream = fs.createReadStream(filePath);
    stream.on("error", () => res.destroy());
    res.on("close", () => stream.destroy());
    stream.pipe(res);
  });
});

server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;
server.requestTimeout = 0;
server.maxRequestsPerSocket = 0;

server.listen({ port: PORT, host: HOST, backlog: 511 }, () => {
  console.log("HPLC dashboard serving " + ROOT);
  console.log("  http://" + HOST + ":" + PORT + "/");
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error("Port " + PORT + " is already in use. Stop the other server or pass a different port.");
  } else {
    console.error(err);
  }
  process.exit(1);
});

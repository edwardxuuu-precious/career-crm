import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createDataApiMiddleware, DEFAULT_DATA_DIR } from "./storage.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_DIST_DIR = path.resolve(__dirname, "..", "dist");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_TYPES[ext] ?? "application/octet-stream";
}

function sendText(res, statusCode, message) {
  if (res.writableEnded) return;
  res.writeHead(statusCode, {
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(message);
}

async function serveFile(res, filePath, method, isAssetPath) {
  const data = await fs.readFile(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const cacheControl =
    ext === ".html"
      ? "no-cache"
      : isAssetPath
        ? "public, max-age=31536000, immutable"
        : "no-cache";

  res.writeHead(200, {
    "Content-Type": getMimeType(filePath),
    "Content-Length": data.length,
    "Cache-Control": cacheControl,
  });
  if (method === "HEAD") {
    res.end();
    return;
  }
  res.end(data);
}

export function createAppServer({
  distDir = DEFAULT_DIST_DIR,
  dataDir = DEFAULT_DATA_DIR,
} = {}) {
  const resolvedDistDir = path.resolve(distDir);
  const apiMiddleware = createDataApiMiddleware(dataDir);

  return http.createServer(async (req, res) => {
    try {
      let passedThrough = false;
      await apiMiddleware(req, res, (err) => {
        if (err) {
          sendText(res, 500, "Internal Server Error");
          return;
        }
        passedThrough = true;
      });

      if (!passedThrough || res.writableEnded) {
        return;
      }

      const method = (req.method ?? "GET").toUpperCase();
      if (method !== "GET" && method !== "HEAD") {
        res.writeHead(405, {
          "Content-Type": "text/plain; charset=utf-8",
          Allow: "GET, HEAD",
        });
        res.end("Method Not Allowed");
        return;
      }

      const rawUrl = req.url ?? "/";
      const queryIdx = rawUrl.indexOf("?");
      const rawPathname = queryIdx === -1 ? rawUrl : rawUrl.slice(0, queryIdx);

      let decodedPath;
      try {
        decodedPath = decodeURIComponent(rawPathname);
      } catch {
        sendText(res, 400, "Bad Request");
        return;
      }

      if (decodedPath.includes("\0")) {
        sendText(res, 400, "Bad Request");
        return;
      }

      const normalizedRequest = decodedPath === "/" ? "/index.html" : decodedPath;
      const relativePath = normalizedRequest.replace(/^\/+/, "");
      const candidatePath = path.resolve(resolvedDistDir, relativePath);

      if (
        candidatePath !== resolvedDistDir &&
        !candidatePath.startsWith(resolvedDistDir + path.sep)
      ) {
        sendText(res, 403, "Forbidden");
        return;
      }

      try {
        const stat = await fs.stat(candidatePath);
        if (stat.isFile()) {
          const isAsset = normalizedRequest.startsWith("/assets/");
          await serveFile(res, candidatePath, method, isAsset);
          return;
        }
      } catch (err) {
        if (!err || typeof err !== "object" || err.code !== "ENOENT") {
          throw err;
        }
      }

      const hasExtension = path.extname(candidatePath) !== "";
      const isAssetPath = normalizedRequest.startsWith("/assets/");
      if (hasExtension || isAssetPath) {
        sendText(res, 404, "Not Found");
        return;
      }

      const indexPath = path.join(resolvedDistDir, "index.html");
      try {
        await serveFile(res, indexPath, method, false);
      } catch (err) {
        if (err && typeof err === "object" && err.code === "ENOENT") {
          sendText(res, 503, "Application build not found. Run pnpm build first.");
          return;
        }
        throw err;
      }
    } catch {
      sendText(res, 500, "Internal Server Error");
    }
  });
}

const entryPath = process.argv[1] ? path.resolve(process.argv[1]) : "";
const selfPath = path.resolve(fileURLToPath(import.meta.url));
if (entryPath === selfPath) {
  const host = process.env.HOST || "127.0.0.1";
  const port = Number(process.env.PORT || 4173);
  const server = createAppServer();
  server.listen(port, host, () => {
    console.log(`Career CRM server listening on http://${host}:${port}`);
  });
}

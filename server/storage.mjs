import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_DATA_DIR = path.resolve(__dirname, "..", "data");

const MAX_BODY_BYTES = 5 * 1024 * 1024;
const writeQueues = new Map();

class StoreValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "StoreValidationError";
    this.statusCode = 400;
  }
}

class PayloadTooLargeError extends Error {
  constructor(message) {
    super(message);
    this.name = "PayloadTooLargeError";
    this.statusCode = 413;
  }
}

function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateStorePayload(payload) {
  if (!isPlainObject(payload)) {
    throw new StoreValidationError("Payload must be a JSON object");
  }
  if (!Array.isArray(payload.records)) {
    throw new StoreValidationError("Payload must contain a records array");
  }
  if (!payload.records.every(isPlainObject)) {
    throw new StoreValidationError("Every item in records must be an object");
  }
  if (!isPlainObject(payload.config)) {
    throw new StoreValidationError("Payload must contain a config object");
  }
  if (
    payload.version !== undefined &&
    (typeof payload.version !== "number" || !Number.isFinite(payload.version))
  ) {
    throw new StoreValidationError("Payload version must be a finite number");
  }

  return {
    version: payload.version ?? 1,
    config: payload.config,
    records: payload.records,
  };
}

function enqueueWrite(lockKey, task) {
  const prev = writeQueues.get(lockKey) ?? Promise.resolve();
  const next = prev.then(task, task);
  const cleanup = next.finally(() => {
    if (writeQueues.get(lockKey) === cleanup) {
      writeQueues.delete(lockKey);
    }
  });
  writeQueues.set(lockKey, cleanup);
  return next;
}

export function resolveStorePaths(dataDir = DEFAULT_DATA_DIR) {
  const resolvedDir = path.resolve(dataDir);
  return {
    dataDir: resolvedDir,
    localPath: path.join(resolvedDir, "local.json"),
    demoPath: path.join(resolvedDir, "demo.json"),
  };
}

async function readAndValidateJson(filePath) {
  const raw = await fs.readFile(filePath, "utf8");
  const parsed = JSON.parse(raw);
  return validateStorePayload(parsed);
}

export async function readStore(dataDir = DEFAULT_DATA_DIR) {
  const paths = resolveStorePaths(dataDir);

  try {
    const payload = await readAndValidateJson(paths.localPath);
    return { mode: "local", payload };
  } catch (err) {
    if (!err || typeof err !== "object" || err.code !== "ENOENT") {
      throw err;
    }
  }

  const payload = await readAndValidateJson(paths.demoPath);
  return { mode: "demo", payload };
}

export async function writeStore(payload, dataDir = DEFAULT_DATA_DIR) {
  const normalized = validateStorePayload(payload);
  const paths = resolveStorePaths(dataDir);

  return enqueueWrite(paths.localPath, async () => {
    await fs.mkdir(paths.dataDir, { recursive: true });
    const tmpPath = path.join(
      paths.dataDir,
      `.local.${process.pid}.${crypto.randomUUID()}.tmp`
    );
    const serialized = `${JSON.stringify(normalized, null, 2)}\n`;

    try {
      await fs.writeFile(tmpPath, serialized, "utf8");
      await fs.rename(tmpPath, paths.localPath);
    } catch (err) {
      await fs.rm(tmpPath, { force: true }).catch(() => {});
      throw err;
    }

    return { mode: "local", payload: normalized };
  });
}

export async function resetToDemo(dataDir = DEFAULT_DATA_DIR) {
  const paths = resolveStorePaths(dataDir);
  await enqueueWrite(paths.localPath, async () => {
    await fs.rm(paths.localPath, { force: true });
  });
  return readStore(dataDir);
}

function sendJson(res, statusCode, body, extraHeaders = {}) {
  if (res.writableEnded) return;
  const serialized = JSON.stringify(body);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...extraHeaders,
  });
  res.end(serialized);
}

function readRequestBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const contentLengthHeader = req.headers["content-length"];
    if (contentLengthHeader !== undefined) {
      const contentLength = Number(contentLengthHeader);
      if (Number.isFinite(contentLength) && contentLength > maxBytes) {
        req.resume();
        reject(new PayloadTooLargeError("Request body exceeds 5MB limit"));
        return;
      }
    }

    const chunks = [];
    let totalBytes = 0;
    let settled = false;

    req.on("data", (chunk) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buf.length;
      if (totalBytes > maxBytes) {
        settled = true;
        req.destroy();
        reject(new PayloadTooLargeError("Request body exceeds 5MB limit"));
        return;
      }
      chunks.push(buf);
    });

    req.on("end", () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(chunks).toString("utf8"));
    });

    req.on("aborted", () => {
      if (settled) return;
      settled = true;
      reject(new StoreValidationError("Request aborted before body completed"));
    });

    req.on("error", (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

export function createDataApiMiddleware(dataDir = DEFAULT_DATA_DIR) {
  return async function dataApiMiddleware(req, res, next) {
    const pathname = new URL(req.url ?? "/", "http://127.0.0.1").pathname;
    const method = (req.method ?? "GET").toUpperCase();

    if (pathname === "/api/data") {
      if (method === "GET") {
        try {
          const result = await readStore(dataDir);
          sendJson(res, 200, result);
        } catch (err) {
          const message = err instanceof Error ? err.message : "Failed to read store";
          sendJson(res, 500, { error: message });
        }
        return;
      }

      if (method === "PUT") {
        try {
          const rawBody = await readRequestBody(req, MAX_BODY_BYTES);
          let parsed;
          try {
            parsed = JSON.parse(rawBody);
          } catch {
            sendJson(res, 400, { error: "Invalid JSON body" });
            return;
          }

          const result = await writeStore(parsed, dataDir);
          sendJson(res, 200, result);
        } catch (err) {
          if (err instanceof PayloadTooLargeError) {
            sendJson(res, 413, { error: err.message });
            return;
          }
          if (err instanceof StoreValidationError) {
            sendJson(res, 400, { error: err.message });
            return;
          }
          const message = err instanceof Error ? err.message : "Failed to write store";
          sendJson(res, 500, { error: message });
        }
        return;
      }

      sendJson(res, 405, { error: "Method Not Allowed" }, { Allow: "GET, PUT" });
      return;
    }

    if (pathname === "/api/data/reset") {
      if (method === "POST") {
        try {
          const result = await resetToDemo(dataDir);
          sendJson(res, 200, result);
        } catch (err) {
          const message = err instanceof Error ? err.message : "Failed to reset store";
          sendJson(res, 500, { error: message });
        }
        return;
      }

      sendJson(res, 405, { error: "Method Not Allowed" }, { Allow: "POST" });
      return;
    }

    if (typeof next === "function") {
      next();
      return;
    }
    return false;
  };
}

import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_DATA_DIR = path.resolve(__dirname, "..", "data");

export function resolveStorePaths(dataDir = DEFAULT_DATA_DIR) {
  return {
    dataDir,
    localPath: path.join(dataDir, "local.json"),
    demoPath: path.join(dataDir, "demo.json"),
  };
}

export async function readStore(_dataDir = DEFAULT_DATA_DIR) {
  throw new Error("Not implemented: readStore");
}

export async function writeStore(_payload, _dataDir = DEFAULT_DATA_DIR) {
  throw new Error("Not implemented: writeStore");
}

export async function resetToDemo(_dataDir = DEFAULT_DATA_DIR) {
  throw new Error("Not implemented: resetToDemo");
}

export function createDataApiMiddleware(_dataDir = DEFAULT_DATA_DIR) {
  return async function dataApiMiddleware(_req, _res, next) {
    if (typeof next === "function") next();
  };
}

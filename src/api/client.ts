import type { DataFilePayload, StorageMode } from "../domain/types.ts";
import {
  DEFAULT_WORKSPACE_CONFIG,
  parseDataFilePayload,
} from "../domain/validation.ts";

export const FALLBACK_STORAGE_KEY = "career_crm_fallback_v1";

export interface WorkspaceApiResult {
  mode: StorageMode;
  payload: DataFilePayload;
}

function isRecordObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isServerMode(value: unknown): value is "local" | "demo" {
  return value === "local" || value === "demo";
}

function isJsonResponse(response: Response): boolean {
  const contentType = response.headers.get("content-type") ?? "";
  return contentType.toLowerCase().includes("application/json");
}

function createEmptyBrowserPayload(): DataFilePayload {
  return {
    version: 1,
    config: { ...DEFAULT_WORKSPACE_CONFIG },
    records: [],
  };
}

function parseServerEnvelope(raw: unknown): WorkspaceApiResult | null {
  if (!isRecordObject(raw) || !isServerMode(raw.mode)) {
    return null;
  }
  const payload = parseDataFilePayload(raw.payload);
  return { mode: raw.mode, payload };
}

function readFallbackFromStorage(): WorkspaceApiResult {
  try {
    const rawText = window.localStorage.getItem(FALLBACK_STORAGE_KEY);
    if (!rawText) {
      return { mode: "browser", payload: createEmptyBrowserPayload() };
    }
    const parsedJson: unknown = JSON.parse(rawText);
    return { mode: "browser", payload: parseDataFilePayload(parsedJson) };
  } catch {
    return { mode: "browser", payload: createEmptyBrowserPayload() };
  }
}

function writeFallbackToStorage(payload: DataFilePayload): void {
  try {
    window.localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    throw new Error("无法写入浏览器离线缓存，请检查存储空间或隐私设置");
  }
}

function clearFallbackStorage(): void {
  try {
    window.localStorage.removeItem(FALLBACK_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted browser contexts.
  }
}

export async function fetchWorkspaceData(): Promise<WorkspaceApiResult> {
  try {
    const response = await fetch("/api/data", {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    if (response.ok && isJsonResponse(response)) {
      const json: unknown = await response.json();
      const envelope = parseServerEnvelope(json);
      if (envelope) {
        return envelope;
      }
    }
  } catch {
    // API unreachable; fall back cleanly to browser storage.
  }
  return readFallbackFromStorage();
}

class ApiValidationError extends Error {}

export async function saveWorkspaceData(
  payload: DataFilePayload
): Promise<WorkspaceApiResult> {
  try {
    const response = await fetch("/api/data", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (response.ok && isJsonResponse(response)) {
      const json: unknown = await response.json();
      const envelope = parseServerEnvelope(json);
      if (envelope) {
        return envelope;
      }
    }

    if ((response.status === 400 || response.status === 422) && isJsonResponse(response)) {
      const errJson: unknown = await response.json();
      const message =
        isRecordObject(errJson) && typeof errJson.error === "string"
          ? errJson.error
          : "数据格式校验未通过";
      throw new ApiValidationError(message);
    }
  } catch (err) {
    if (err instanceof ApiValidationError) {
      throw err;
    }
  }

  writeFallbackToStorage(payload);
  return { mode: "browser", payload };
}

export async function resetWorkspaceData(): Promise<WorkspaceApiResult> {
  try {
    const response = await fetch("/api/data/reset", {
      method: "POST",
      headers: { Accept: "application/json" },
    });
    if (response.ok && isJsonResponse(response)) {
      const json: unknown = await response.json();
      const envelope = parseServerEnvelope(json);
      if (envelope) {
        clearFallbackStorage();
        return envelope;
      }
    }
  } catch {
    // API unreachable; fall back to clearing browser cache.
  }

  clearFallbackStorage();
  return { mode: "browser", payload: createEmptyBrowserPayload() };
}

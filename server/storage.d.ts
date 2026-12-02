import type { IncomingMessage, ServerResponse } from "node:http";
import type { DataFilePayload, StoreReadResult } from "../src/domain/types.ts";

export const DEFAULT_DATA_DIR: string;

export function resolveStorePaths(dataDir?: string): {
  dataDir: string;
  localPath: string;
  demoPath: string;
};

export function readStore(dataDir?: string): Promise<StoreReadResult>;

export function writeStore(
  payload: DataFilePayload,
  dataDir?: string
): Promise<StoreReadResult>;

export function resetToDemo(dataDir?: string): Promise<StoreReadResult>;

export function createDataApiMiddleware(
  dataDir?: string
): (
  req: IncomingMessage,
  res: ServerResponse,
  next?: (err?: unknown) => void
) => Promise<void>;

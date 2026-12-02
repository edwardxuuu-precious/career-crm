import type { JobRecord } from "./types.ts";

export function escapeCsvCell(_value: string | number | undefined | null): string {
  throw new Error("Not implemented: escapeCsvCell");
}

export function recordsToCsv(_records: readonly JobRecord[]): string {
  throw new Error("Not implemented: recordsToCsv");
}

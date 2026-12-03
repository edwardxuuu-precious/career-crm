import type { JobRecord } from "./types.ts";

const CSV_HEADERS = [
  "id",
  "company",
  "role",
  "stage",
  "priority",
  "salary",
  "salaryMin",
  "district",
  "batchTag",
  "sourceType",
  "lastTime",
  "lastStatus",
  "jdSummary",
  "pitchAngle",
  "strategy",
  "url",
  "下一步动作",
  "跟进截止日",
] as const;

/**
 * Format a single CSV field according to RFC-4180.
 */
export function escapeCsvCell(value: string | number | undefined | null): string {
  if (value === undefined || value === null) return "";
  const text = String(value);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function recordsToCsv(records: readonly JobRecord[]): string {
  const lines: string[] = [CSV_HEADERS.join(",")];

  for (const record of records) {
    const row = [
      record.id,
      record.company,
      record.role,
      record.stage,
      record.priority,
      record.salary,
      record.salaryMin,
      record.district,
      record.batchTag ?? "",
      record.sourceType ?? "",
      record.lastTime,
      record.lastStatus,
      record.jdSummary ?? "",
      record.pitchAngle ?? "",
      record.strategy,
      record.url,
      record.nextAction ?? "",
      record.nextDueDate ?? "",
    ];
    lines.push(row.map(escapeCsvCell).join(","));
  }

  return lines.join("\n");
}

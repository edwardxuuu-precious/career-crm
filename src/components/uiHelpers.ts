import { getSmartListPreset } from "../domain/smartLists.ts";
import type { RottingInfo, SmartListId } from "../domain/types.ts";
import { formatIsoDate } from "../domain/validation.ts";

export const SMART_LIST_V3_LABELS: Partial<Record<SmartListId, string>> = {
  inbox_priority: "收件箱",
  all_records: "机会列表",
  unread_hot: "未读",
  rotting: "待跟进",
  todo_apply: "待投递",
  salary_30plus: "高薪 ≥30K",
  archive: "已归档",
};

export function getSmartListDisplayTitle(id: SmartListId): string {
  return SMART_LIST_V3_LABELS[id] ?? getSmartListPreset(id).label;
}

export function formatCompactTime(rawTime: string): string {
  const trimmed = rawTime.trim();
  if (!trimmed) return "—";
  const isoMatch = /^(\d{4})-(\d{2}-\d{2})(?:\s+\d{1,2}:\d{2})?$/.exec(trimmed);
  if (isoMatch?.[2]) {
    return isoMatch[2];
  }
  const shortDateTime = /^(\d{1,2}-\d{1,2})\s+\d{1,2}:\d{2}$/.exec(trimmed);
  if (shortDateTime?.[1]) {
    return shortDateTime[1];
  }
  return trimmed;
}

export function formatCompactRottingLabel(rotting: RottingInfo): string {
  return rotting.label.replace(/\s+/g, "");
}

export function formatDueTriggerLabel(
  nextDueDate: string | undefined,
  rotting: RottingInfo,
  todayIso: string,
  tomorrowIso: string
): string {
  if (nextDueDate) {
    const mmdd = nextDueDate.length >= 10 ? nextDueDate.slice(5) : nextDueDate;
    if (rotting.isOverdue) {
      return `${formatCompactRottingLabel(rotting)} · ${mmdd}`;
    }
    if (nextDueDate === todayIso) {
      return `今天 ${mmdd}`;
    }
    if (nextDueDate === tomorrowIso) {
      return `明天 ${mmdd}`;
    }
    return mmdd;
  }
  if (rotting.level !== "none") {
    return `${formatCompactRottingLabel(rotting)} · 设提醒`;
  }
  return "设提醒";
}

export function getSafeExternalUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function getExportFilename(ext: "json" | "csv"): string {
  return `career-crm-${formatIsoDate()}.${ext}`;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to legacy execCommand copy below.
  }
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "true");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

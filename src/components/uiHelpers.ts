import type { Priority } from "../domain/types.ts";
import { formatIsoDate } from "../domain/validation.ts";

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

export function getPriorityBadgeClass(priority: Priority): string {
  switch (priority) {
    case "P0":
      return "badge-p0";
    case "P1":
      return "badge-p1";
    case "P2":
      return "badge-p2";
  }
}

export function getStatusStripParts(
  lastStatus: string,
  isHot: boolean
): { prefix: string | null; text: string } {
  const text = lastStatus.trim() || "暂无最新动态";
  if (isHot && !text.startsWith("【未读")) {
    return { prefix: "未读消息：", text };
  }
  return { prefix: null, text };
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

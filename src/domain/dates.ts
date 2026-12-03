export interface IsoDateParts {
  year: number;
  month: number;
  day: number;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function buildLocalTimestamp(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number
): number {
  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return 0;
  }
  const date = new Date(year, month - 1, day, hour, minute, 0, 0);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return 0;
  }
  return date.getTime();
}

/**
 * Parse a strict YYYY-MM-DD calendar date string, rejecting impossible dates such as Feb 30.
 */
export function parseIsoDateParts(value: string): IsoDateParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match?.[1] || !match[2] || !match[3]) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

export function isValidIsoDate(value: string): boolean {
  return parseIsoDateParts(value) !== null;
}

export function formatIsoDate(date?: Date): string {
  const d = date ?? new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function addDaysIsoDate(days: number, from?: Date): string {
  const base = from ?? new Date();
  const target = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
  return formatIsoDate(target);
}

/**
 * Signed whole-day calendar difference (`reference - target`).
 * Positive when `target` is in the past; 0 on the same local calendar day.
 */
export function diffCalendarDays(reference: Date, target: IsoDateParts): number {
  const refUtc = Date.UTC(
    reference.getFullYear(),
    reference.getMonth(),
    reference.getDate()
  );
  const targetUtc = Date.UTC(target.year, target.month - 1, target.day);
  return Math.round((refUtc - targetUtc) / 86_400_000);
}

export function formatNowStamp(date?: Date): string {
  const d = date ?? new Date();
  return `${formatIsoDate(d)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/**
 * Parse heterogeneous Chinese/ISO timestamp strings into epoch milliseconds.
 * Returns 0 for non-date status labels such as "待投递" or "未知".
 */
export function parseTimeKey(timeStr: string, referenceDate?: Date): number {
  const trimmed = timeStr.trim();
  if (!trimmed) return 0;

  const ref = referenceDate ?? new Date();

  if (trimmed === "刚刚") {
    return ref.getTime();
  }

  const minutesAgo = /^(\d+)\s*分钟前$/.exec(trimmed);
  if (minutesAgo?.[1]) {
    return ref.getTime() - Number(minutesAgo[1]) * 60_000;
  }

  const hoursAgo = /^(\d+)\s*小时前$/.exec(trimmed);
  if (hoursAgo?.[1]) {
    return ref.getTime() - Number(hoursAgo[1]) * 3_600_000;
  }

  if (
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/.test(
      trimmed
    )
  ) {
    const parsed = Date.parse(trimmed);
    return Number.isNaN(parsed) ? 0 : parsed;
  }

  const fullDate =
    /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s]+(\d{1,2}):(\d{1,2})(?::\d{1,2})?)?$/.exec(
      trimmed
    );
  if (fullDate?.[1] && fullDate[2] && fullDate[3]) {
    return buildLocalTimestamp(
      Number(fullDate[1]),
      Number(fullDate[2]),
      Number(fullDate[3]),
      fullDate[4] ? Number(fullDate[4]) : 0,
      fullDate[5] ? Number(fullDate[5]) : 0
    );
  }

  const shortDate = /^(\d{1,2})[-/](\d{1,2})(?:\s+(\d{1,2}):(\d{1,2}))?$/.exec(trimmed);
  if (shortDate?.[1] && shortDate[2]) {
    return buildLocalTimestamp(
      ref.getFullYear(),
      Number(shortDate[1]),
      Number(shortDate[2]),
      shortDate[3] ? Number(shortDate[3]) : 0,
      shortDate[4] ? Number(shortDate[4]) : 0
    );
  }

  const cnDate = /^(?:(\d{4})年)?(\d{1,2})月(\d{1,2})日(?:\s*(\d{1,2}):(\d{1,2}))?$/.exec(
    trimmed
  );
  if (cnDate?.[2] && cnDate[3]) {
    return buildLocalTimestamp(
      cnDate[1] ? Number(cnDate[1]) : ref.getFullYear(),
      Number(cnDate[2]),
      Number(cnDate[3]),
      cnDate[4] ? Number(cnDate[4]) : 0,
      cnDate[5] ? Number(cnDate[5]) : 0
    );
  }

  const relativeDay = /^(今天|昨天|前天)(?:\s*(\d{1,2}):(\d{1,2}))?$/.exec(trimmed);
  if (relativeDay?.[1]) {
    const offsetDays =
      relativeDay[1] === "今天" ? 0 : relativeDay[1] === "昨天" ? 1 : 2;
    const base = new Date(
      ref.getFullYear(),
      ref.getMonth(),
      ref.getDate() - offsetDays,
      relativeDay[2] ? Number(relativeDay[2]) : 0,
      relativeDay[3] ? Number(relativeDay[3]) : 0,
      0,
      0
    );
    const hour = relativeDay[2] ? Number(relativeDay[2]) : 0;
    const minute = relativeDay[3] ? Number(relativeDay[3]) : 0;
    if (hour > 23 || minute > 59) return 0;
    return base.getTime();
  }

  const timeOnly = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
  if (timeOnly?.[1] && timeOnly[2]) {
    return buildLocalTimestamp(
      ref.getFullYear(),
      ref.getMonth() + 1,
      ref.getDate(),
      Number(timeOnly[1]),
      Number(timeOnly[2])
    );
  }

  return 0;
}

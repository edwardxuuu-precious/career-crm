import { STAGE_MAP } from "./stages.ts";
import type {
  FilterState,
  JobRecord,
  Priority,
  SalaryFilter,
  SalaryTierId,
} from "./types.ts";

export const DEFAULT_FILTER: FilterState = {
  search: "",
  stage: "all",
  onlyActive: false,
  unreadOnly: false,
  backlogOnly: false,
  hasJdOnly: false,
  batch: "all",
  district: "all",
  priority: "all",
  salary: "all",
  sortBy: "priority",
  sortDir: "asc",
};

const DISTRICT_RULES: ReadonlyArray<readonly [RegExp, string]> = [
  [/科技园|深圳湾|科苑|高新园|后海|前海|蛇口|粤海|留仙洞|西丽|华侨城|南山/, "南山"],
  [/车公庙|华强北|香蜜湖|购物公园|会展中心|竹子林|梅林|福田/, "福田"],
  [/西乡|新安|宝安中心|沙井|松岗|福永|宝安/, "宝安"],
  [/坂田|大运|龙城|布吉|平湖|龙岗/, "龙岗"],
  [/民治|红山|深圳北|观澜|龙华/, "龙华"],
  [/光明/, "光明"],
  [/罗湖|蔡屋围|东门|水贝/, "罗湖"],
  [/盐田|沙头角/, "盐田"],
  [/坪山/, "坪山"],
  [/北京/, "北京"],
  [/上海/, "上海"],
  [/杭州/, "杭州"],
  [/广州/, "广州"],
  [/成都/, "成都"],
  [/苏州/, "苏州"],
  [/远程|居家|remote/i, "远程"],
];

const PRIORITY_RANK: Record<Priority, number> = {
  P0: 0,
  P1: 1,
  P2: 2,
};

const UNREAD_HOT_STATUS_RE = /【未读|未读消息|新回复|对方发来/;
const UNREAD_HOT_TAG_RE = /未读急回/;

function matchDistrictRule(text: string): string | undefined {
  for (const [pattern, canonical] of DISTRICT_RULES) {
    if (pattern.test(text)) {
      return canonical;
    }
  }
  return undefined;
}

/**
 * Normalize district and sub-area labels to canonical city/district buckets.
 */
export function classifyDistrict(district: string, address = ""): string {
  const cleanDistrict = district.trim();
  if (cleanDistrict) {
    const matched = matchDistrictRule(cleanDistrict);
    if (matched) return matched;
  }

  const cleanAddress = address.trim();
  if (cleanAddress) {
    const matched = matchDistrictRule(cleanAddress);
    if (matched) return matched;
  }

  return cleanDistrict || "其他";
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

  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/.test(trimmed)) {
    const parsed = Date.parse(trimmed);
    return Number.isNaN(parsed) ? 0 : parsed;
  }

  const fullDate = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s]+(\d{1,2}):(\d{1,2})(?::\d{1,2})?)?$/.exec(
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

export function isUnreadHot(record: JobRecord): boolean {
  if (STAGE_MAP[record.stage].group === "archive") {
    return false;
  }
  return (
    UNREAD_HOT_STATUS_RE.test(record.lastStatus) ||
    record.tags.some((tag) => UNREAD_HOT_TAG_RE.test(tag))
  );
}

export function getSalaryTier(salaryMin: number): SalaryTierId {
  if (!Number.isFinite(salaryMin) || salaryMin <= 0) return "tbd";
  if (salaryMin >= 40) return "40plus";
  if (salaryMin >= 30) return "30_39";
  if (salaryMin >= 20) return "20_29";
  return "lt20";
}

export function matchesSalary(salaryMin: number, filter: SalaryFilter): boolean {
  if (filter === "all") return true;
  return getSalaryTier(salaryMin) === filter;
}

export function isDefaultFilter(filter: FilterState): boolean {
  return (
    filter.search === DEFAULT_FILTER.search &&
    filter.stage === DEFAULT_FILTER.stage &&
    filter.onlyActive === DEFAULT_FILTER.onlyActive &&
    filter.unreadOnly === DEFAULT_FILTER.unreadOnly &&
    filter.backlogOnly === DEFAULT_FILTER.backlogOnly &&
    filter.hasJdOnly === DEFAULT_FILTER.hasJdOnly &&
    filter.batch === DEFAULT_FILTER.batch &&
    filter.district === DEFAULT_FILTER.district &&
    filter.priority === DEFAULT_FILTER.priority &&
    filter.salary === DEFAULT_FILTER.salary &&
    filter.sortBy === DEFAULT_FILTER.sortBy &&
    filter.sortDir === DEFAULT_FILTER.sortDir
  );
}

export function getFilterOptions(records: readonly JobRecord[]): {
  batches: string[];
  districts: string[];
} {
  const batchSet = new Set<string>();
  const districtSet = new Set<string>();

  for (const record of records) {
    const batch = record.batchTag?.trim();
    if (batch) {
      batchSet.add(batch);
    }
    districtSet.add(classifyDistrict(record.district, record.address));
  }

  return {
    batches: Array.from(batchSet).sort((a, b) => a.localeCompare(b, "zh-Hans-CN")),
    districts: Array.from(districtSet).sort((a, b) =>
      a.localeCompare(b, "zh-Hans-CN")
    ),
  };
}

function matchesSearch(record: JobRecord, query: string): boolean {
  const fields: Array<string | undefined> = [
    record.company,
    record.role,
    record.district,
    record.address,
    record.lastStatus,
    record.strategy,
    record.jdSummary,
    record.pitchAngle,
    record.batchTag,
    record.sourceType,
    record.recruiter,
  ];
  if (fields.some((field) => field?.toLowerCase().includes(query))) {
    return true;
  }
  return record.tags.some((tag) => tag.toLowerCase().includes(query));
}

export function filterRecords(
  records: readonly JobRecord[],
  filter: FilterState
): JobRecord[] {
  const query = filter.search.trim().toLowerCase();

  const filtered = records.filter((record) => {
    if (query && !matchesSearch(record, query)) return false;
    if (filter.stage !== "all" && record.stage !== filter.stage) return false;
    if (filter.onlyActive && STAGE_MAP[record.stage].group !== "active") {
      return false;
    }
    if (filter.unreadOnly && !isUnreadHot(record)) return false;
    if (filter.backlogOnly && record.stage !== "todo_apply") return false;
    if (filter.hasJdOnly && !record.jdSummary?.trim()) return false;
    if (
      filter.batch !== "all" &&
      (record.batchTag?.trim() || "未分组") !== filter.batch
    ) {
      return false;
    }
    if (
      filter.district !== "all" &&
      classifyDistrict(record.district, record.address) !== filter.district
    ) {
      return false;
    }
    if (filter.priority !== "all" && record.priority !== filter.priority) {
      return false;
    }
    if (!matchesSalary(record.salaryMin, filter.salary)) return false;
    return true;
  });

  return sortRecords(filtered, filter.sortBy, filter.sortDir);
}

function compareByPriorityAsc(a: JobRecord, b: JobRecord, now: Date): number {
  const priorityDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
  if (priorityDiff !== 0) return priorityDiff;

  const hotDiff = (isUnreadHot(b) ? 1 : 0) - (isUnreadHot(a) ? 1 : 0);
  if (hotDiff !== 0) return hotDiff;

  const timeDiff = parseTimeKey(b.lastTime, now) - parseTimeKey(a.lastTime, now);
  if (timeDiff !== 0) return timeDiff;

  return b.salaryMin - a.salaryMin;
}

export function sortRecords(
  records: readonly JobRecord[],
  sortBy: FilterState["sortBy"],
  sortDir: FilterState["sortDir"]
): JobRecord[] {
  const factor = sortDir === "asc" ? 1 : -1;
  const now = new Date();

  return [...records].sort((a, b) => {
    let cmp: number;
    switch (sortBy) {
      case "priority":
        cmp = compareByPriorityAsc(a, b, now);
        break;
      case "time":
        cmp = parseTimeKey(a.lastTime, now) - parseTimeKey(b.lastTime, now);
        break;
      case "salary":
        cmp = a.salaryMin - b.salaryMin;
        break;
      case "company":
        cmp = a.company.localeCompare(b.company, "zh-Hans-CN");
        break;
      default: {
        const _exhaustive: never = sortBy;
        return _exhaustive;
      }
    }
    return cmp === 0 ? 0 : cmp * factor;
  });
}

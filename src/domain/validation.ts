import {
  addDaysIsoDate,
  formatIsoDate,
  formatNowStamp,
  isValidIsoDate,
} from "./dates.ts";
import { isPriority, isStageId } from "./stages.ts";
import type {
  BattlePlanSection,
  DataFilePayload,
  DueDiligenceChecks,
  HistoryEntry,
  JobRecord,
  WorkspaceConfig,
} from "./types.ts";

export { addDaysIsoDate, formatIsoDate, formatNowStamp, isValidIsoDate };

export const DEFAULT_WORKSPACE_CONFIG: WorkspaceConfig = {
  appTitle: "求职管理",
  profileTagline: "本地优先求职漏斗 · 点击「作战手册」自定义个人定位与面试策略",
  snapshotLabel: "演示数据集",
  battlePlan: [],
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(
  obj: Record<string, unknown>,
  key: string,
  fallback = ""
): string {
  const val = obj[key];
  return typeof val === "string" ? val : fallback;
}

function readOptionalTrimmed(
  obj: Record<string, unknown>,
  key: string
): string | undefined {
  const val = obj[key];
  if (typeof val !== "string") return undefined;
  const trimmed = val.trim();
  return trimmed ? trimmed : undefined;
}

function readOptionalIsoDate(
  obj: Record<string, unknown>,
  key: string
): string | undefined {
  const trimmed = readOptionalTrimmed(obj, key);
  if (!trimmed || !isValidIsoDate(trimmed)) return undefined;
  return trimmed;
}

function readNonNegativeNumber(
  obj: Record<string, unknown>,
  key: string,
  fallback = 0
): number {
  const val = obj[key];
  if (typeof val === "number" && Number.isFinite(val) && val >= 0) {
    return val;
  }
  return fallback;
}

function readStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const items: string[] = [];
  for (const entry of value) {
    if (typeof entry === "string") {
      const trimmed = entry.trim();
      if (trimmed) items.push(trimmed);
    }
  }
  return items;
}

function normalizeHistory(value: unknown): HistoryEntry[] {
  if (!Array.isArray(value)) return [];
  const entries: HistoryEntry[] = [];

  for (const item of value) {
    if (!isPlainObject(item)) continue;
    const time = readString(item, "time").trim();
    const event = readString(item, "event").trim();
    if (!time && !event) continue;

    const entry: HistoryEntry = { time, event };
    const prevTime = readOptionalTrimmed(item, "prevTime");
    const prevStatus = readOptionalTrimmed(item, "prevStatus");
    if (prevTime) entry.prevTime = prevTime;
    if (prevStatus) entry.prevStatus = prevStatus;
    entries.push(entry);
  }

  return entries;
}

function normalizeChecks(value: unknown): DueDiligenceChecks | undefined {
  if (!isPlainObject(value)) return undefined;
  const checks: DueDiligenceChecks = {};
  let hasAny = false;

  for (const key of ["money", "product", "ammo", "authority"] as const) {
    if (typeof value[key] === "boolean") {
      checks[key] = value[key];
      hasAny = true;
    }
  }

  return hasAny ? checks : undefined;
}

function normalizeBattlePlan(value: unknown): BattlePlanSection[] {
  if (!Array.isArray(value)) return [];
  const sections: BattlePlanSection[] = [];

  for (const item of value) {
    if (!isPlainObject(item)) continue;
    const title = readString(item, "title").trim();
    const items = readStringArray(item.items);
    if (!title && items.length === 0) continue;
    sections.push({ title: title || "未命名章节", items });
  }

  return sections;
}

function normalizeWorkspaceConfig(raw: unknown): WorkspaceConfig {
  if (raw === undefined) {
    return {
      ...DEFAULT_WORKSPACE_CONFIG,
      battlePlan: [],
    };
  }
  if (!isPlainObject(raw)) {
    throw new Error("Invalid data payload: config must be an object");
  }

  const appTitle =
    readString(raw, "appTitle").trim() || DEFAULT_WORKSPACE_CONFIG.appTitle;
  const profileTagline =
    readString(raw, "profileTagline").trim() ||
    DEFAULT_WORKSPACE_CONFIG.profileTagline;
  const snapshotLabel =
    readString(raw, "snapshotLabel").trim() ||
    DEFAULT_WORKSPACE_CONFIG.snapshotLabel;

  const config: WorkspaceConfig = {
    appTitle,
    profileTagline,
    snapshotLabel,
    battlePlan: normalizeBattlePlan(raw.battlePlan),
  };

  if (Array.isArray(raw.privacyKeywords)) {
    config.privacyKeywords = readStringArray(raw.privacyKeywords);
  }

  return config;
}

export function normalizeJobRecord(raw: unknown, index = 0): JobRecord {
  if (!isPlainObject(raw)) {
    throw new Error(`Invalid job record at index ${index}: expected an object`);
  }

  const id = readString(raw, "id").trim() || `job-${index + 1}`;
  const company = readString(raw, "company").trim() || "未命名公司";
  const role = readString(raw, "role").trim() || "待补充岗位";
  const salary = readString(raw, "salary").trim() || "面议";
  const salaryMin = readNonNegativeNumber(raw, "salaryMin", 0);
  const district = readString(raw, "district").trim();
  const address = readString(raw, "address").trim();
  const stage = isStageId(raw.stage) ? raw.stage : "todo_apply";
  const priority = isPriority(raw.priority) ? raw.priority : "P1";

  const record: JobRecord = {
    id,
    company,
    role,
    salary,
    salaryMin,
    district,
    address,
    stage,
    priority,
    fundingScale: readString(raw, "fundingScale").trim(),
    recruiter: readString(raw, "recruiter").trim(),
    resumeVer: readString(raw, "resumeVer").trim(),
    lastTime: readString(raw, "lastTime").trim(),
    lastStatus: readString(raw, "lastStatus").trim(),
    history: normalizeHistory(raw.history),
    strategy: readString(raw, "strategy"),
    scriptLabel: readString(raw, "scriptLabel"),
    script: readString(raw, "script"),
    url: readString(raw, "url").trim(),
    tags: readStringArray(raw.tags),
  };

  const nextAction = readOptionalTrimmed(raw, "nextAction");
  if (nextAction) record.nextAction = nextAction;

  const nextDueDate = readOptionalIsoDate(raw, "nextDueDate");
  if (nextDueDate) record.nextDueDate = nextDueDate;

  const notes = readString(raw, "notes");
  if (notes) record.notes = notes;

  const checks = normalizeChecks(raw.checks);
  if (checks) record.checks = checks;

  const jdSummary = readOptionalTrimmed(raw, "jdSummary");
  if (jdSummary) record.jdSummary = jdSummary;

  const pitchAngle = readOptionalTrimmed(raw, "pitchAngle");
  if (pitchAngle) record.pitchAngle = pitchAngle;

  if (Array.isArray(raw.interviewDetails)) {
    const details = readStringArray(raw.interviewDetails);
    if (details.length > 0) record.interviewDetails = details;
  }

  const sourceType = readOptionalTrimmed(raw, "sourceType");
  if (sourceType) record.sourceType = sourceType;

  const batchTag = readOptionalTrimmed(raw, "batchTag");
  if (batchTag) record.batchTag = batchTag;

  return record;
}

export function parseDataFilePayload(raw: unknown): DataFilePayload {
  if (!isPlainObject(raw)) {
    throw new Error("Invalid data payload: expected an object");
  }
  if (!Array.isArray(raw.records)) {
    throw new Error("Invalid data payload: records must be an array");
  }

  const version =
    typeof raw.version === "number" && Number.isFinite(raw.version) && raw.version > 0
      ? raw.version
      : 1;

  return {
    version,
    config: normalizeWorkspaceConfig(raw.config),
    records: raw.records.map((item, idx) => normalizeJobRecord(item, idx)),
  };
}

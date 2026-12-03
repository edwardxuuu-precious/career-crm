import { DEFAULT_FILTER } from "./filters.ts";
import type { FilterState, SmartListId, ViewMode } from "./types.ts";

export interface SmartListPreset {
  id: SmartListId;
  label: string;
  view: ViewMode;
  filter: FilterState;
  dotColor: string;
}

export const SMART_LISTS: readonly SmartListPreset[] = [
  {
    id: "inbox_priority",
    label: "今日收件箱",
    view: "inbox",
    dotColor: "#D97736",
    filter: {
      ...DEFAULT_FILTER,
      onlyActive: true,
      sortBy: "urgency",
      sortDir: "desc",
    },
  },
  {
    id: "unread_hot",
    label: "未读急回",
    view: "inbox",
    dotColor: "#DC2626",
    filter: {
      ...DEFAULT_FILTER,
      unreadOnly: true,
      sortBy: "urgency",
      sortDir: "desc",
    },
  },
  {
    id: "rotting",
    label: "停滞预警",
    view: "inbox",
    dotColor: "#B45309",
    filter: {
      ...DEFAULT_FILTER,
      rottingOnly: true,
      sortBy: "urgency",
      sortDir: "desc",
    },
  },
  {
    id: "interviewing",
    label: "面试推进",
    view: "inbox",
    dotColor: "#6D28D9",
    filter: {
      ...DEFAULT_FILTER,
      stage: "interviewing",
      sortBy: "urgency",
      sortDir: "desc",
    },
  },
  {
    id: "action_now",
    label: "待我行动",
    view: "inbox",
    dotColor: "#C2410C",
    filter: {
      ...DEFAULT_FILTER,
      stage: "action_now",
      sortBy: "urgency",
      sortDir: "desc",
    },
  },
  {
    id: "p0_resume",
    label: "P0 已发简历",
    view: "inbox",
    dotColor: "#1D4ED8",
    filter: {
      ...DEFAULT_FILTER,
      stage: "resume_review",
      priority: "P0",
      sortBy: "urgency",
      sortDir: "desc",
    },
  },
  {
    id: "todo_apply",
    label: "待投递清单",
    view: "table",
    dotColor: "#0F766E",
    filter: {
      ...DEFAULT_FILTER,
      stage: "todo_apply",
      backlogOnly: true,
      sortBy: "priority",
      sortDir: "asc",
    },
  },
  {
    id: "salary_30plus",
    label: "起薪 ≥ 30K",
    view: "table",
    dotColor: "#047857",
    filter: {
      ...DEFAULT_FILTER,
      salary: "30plus",
      sortBy: "salary",
      sortDir: "desc",
    },
  },
  {
    id: "archive",
    label: "已归档",
    view: "table",
    dotColor: "#64748B",
    filter: {
      ...DEFAULT_FILTER,
      onlyArchive: true,
      sortBy: "time",
      sortDir: "desc",
    },
  },
  {
    id: "all_records",
    label: "全部机会",
    view: "table",
    dotColor: "#4E5665",
    filter: {
      ...DEFAULT_FILTER,
    },
  },
] as const;

const SMART_LIST_MAP: Record<SmartListId, SmartListPreset> = SMART_LISTS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<SmartListId, SmartListPreset>
);

export function getSmartListPreset(id: SmartListId): SmartListPreset {
  const preset = SMART_LIST_MAP[id];
  return {
    ...preset,
    filter: { ...preset.filter },
  };
}

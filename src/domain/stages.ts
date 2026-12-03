import type { Priority, StageGroup, StageId, StageMeta } from "./types.ts";

export const STAGES: readonly StageMeta[] = [
  {
    id: "interviewing",
    label: "面试推进",
    group: "active",
    color: "#6D28D9",
    bg: "#F5F3FF",
    border: "#DDD6FE",
    rotAfterDays: 3,
    description: "已约面试或处于各轮面试评估流程",
  },
  {
    id: "action_now",
    label: "待我行动",
    group: "active",
    color: "#C2410C",
    bg: "#FFF7ED",
    border: "#FED7AA",
    nextStage: "resume_review",
    nextLabel: "转入已发简历",
    rotAfterDays: 1,
    description: "对方已回复或要求发简历、补充信息",
  },
  {
    id: "resume_review",
    label: "已发简历",
    group: "active",
    color: "#1D4ED8",
    bg: "#EFF6FF",
    border: "#BFDBFE",
    nextStage: "interviewing",
    nextLabel: "约到面试",
    rotAfterDays: 4,
    rotCriticalDays: 7,
    description: "简历已投递或已发送，等待用人方初筛邀约",
  },
  {
    id: "read_waiting",
    label: "已读未回",
    group: "active",
    color: "#B45309",
    bg: "#FFFBEB",
    border: "#FDE68A",
    nextStage: "resume_review",
    nextLabel: "已回复发简历",
    rotAfterDays: 2,
    description: "开场沟通已读但未回复，适合二次破冰触达",
  },
  {
    id: "sent_unread",
    label: "已送达",
    group: "active",
    color: "#475569",
    bg: "#F1F5F9",
    border: "#CBD5E1",
    nextStage: "read_waiting",
    nextLabel: "已变已读",
    rotAfterDays: 3,
    description: "已打招呼或已投递，对方尚未查看",
  },
  {
    id: "todo_apply",
    label: "待投递清单",
    group: "backlog",
    color: "#0F766E",
    bg: "#F0FDFA",
    border: "#99F6E4",
    nextStage: "sent_unread",
    nextLabel: "已投递",
    description: "已完成岗位与切入点研判，待发起首轮投递",
  },
  {
    id: "low_salary_hold",
    label: "<20K留底",
    group: "archive",
    color: "#7E22CE",
    bg: "#FAF5FF",
    border: "#E9D5FF",
    description: "薪资低于预期基线，暂存留底观察",
  },
  {
    id: "rejected",
    label: "婉拒/关闭",
    group: "archive",
    color: "#64748B",
    bg: "#F8FAFC",
    border: "#E2E8F0",
    description: "流程终止、岗位关闭或双向不匹配",
  },
  {
    id: "ignored_off",
    label: "已过滤",
    group: "archive",
    color: "#94A3B8",
    bg: "#F8FAFC",
    border: "#E2E8F0",
    description: "主动剔除的噪音或非目标机会",
  },
] as const;

export const STAGE_MAP: Record<StageId, StageMeta> = STAGES.reduce(
  (acc, stage) => {
    acc[stage.id] = stage;
    return acc;
  },
  {} as Record<StageId, StageMeta>
);

export const STAGE_IDS: readonly StageId[] = STAGES.map((s) => s.id);

export const ACTIVE_STAGES: readonly StageMeta[] = STAGES.filter(
  (s) => s.group === "active"
);

export const BACKLOG_STAGES: readonly StageMeta[] = STAGES.filter(
  (s) => s.group === "backlog"
);

export const ARCHIVE_STAGES: readonly StageMeta[] = STAGES.filter(
  (s) => s.group === "archive"
);

export const STAGE_GROUPS: Record<StageGroup, readonly StageMeta[]> = {
  active: ACTIVE_STAGES,
  backlog: BACKLOG_STAGES,
  archive: ARCHIVE_STAGES,
};

export const PRIORITIES: readonly Priority[] = ["P0", "P1", "P2"] as const;

export function isStageId(value: unknown): value is StageId {
  return typeof value === "string" && value in STAGE_MAP;
}

export function isPriority(value: unknown): value is Priority {
  return value === "P0" || value === "P1" || value === "P2";
}

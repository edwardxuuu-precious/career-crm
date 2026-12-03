import { classifyDistrict, getSalaryTier } from "./filters.ts";
import { getRottingInfo, isUnreadHot } from "./rotting.ts";
import { PRIORITIES, STAGE_MAP, STAGES } from "./stages.ts";
import type {
  CountBucket,
  InsightsSummary,
  JobRecord,
  Priority,
  PriorityStageRow,
  SalaryTierId,
  StageId,
} from "./types.ts";

const SALARY_TIER_ORDER: readonly SalaryTierId[] = [
  "40plus",
  "30_39",
  "20_29",
  "lt20",
  "tbd",
];

const SALARY_TIER_META: Record<
  SalaryTierId,
  { label: string; color: string }
> = {
  "40plus": { label: "40K+", color: "#6D28D9" },
  "30_39": { label: "30-39K", color: "#1D4ED8" },
  "20_29": { label: "20-29K", color: "#0F766E" },
  lt20: { label: "<20K", color: "#B45309" },
  tbd: { label: "面议/待定", color: "#64748B" },
};

function createEmptyStageCounts(): Record<StageId, number> {
  return {
    interviewing: 0,
    action_now: 0,
    resume_review: 0,
    read_waiting: 0,
    sent_unread: 0,
    todo_apply: 0,
    low_salary_hold: 0,
    rejected: 0,
    ignored_off: 0,
  } satisfies Record<StageId, number>;
}

function incrementBucket(map: Map<string, number>, key: string): void {
  map.set(key, (map.get(key) ?? 0) + 1);
}

function mapToSortedBuckets(map: Map<string, number>): CountBucket[] {
  return Array.from(map.entries())
    .map(([id, count]) => ({ id, label: id, count }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.label.localeCompare(b.label, "zh-Hans-CN");
    });
}

export function computeInsights(
  records: readonly JobRecord[],
  referenceDate?: Date
): InsightsSummary {
  const ref = referenceDate ?? new Date();
  let activeCount = 0;
  let backlogCount = 0;
  let archiveCount = 0;
  let unreadHotCount = 0;
  let rottingCount = 0;
  let dueTodayCount = 0;
  let overdueCount = 0;
  let interviewingCount = 0;
  let actionNowCount = 0;
  let withJdCount = 0;
  let activeSalarySum = 0;
  let activeSalaryCount = 0;
  let p0ActiveCount = 0;

  const stageCounts = createEmptyStageCounts();
  const districtMap = new Map<string, number>();
  const batchMap = new Map<string, number>();
  const sourceMap = new Map<string, number>();
  const salaryTierMap: Record<SalaryTierId, number> = {
    "40plus": 0,
    "30_39": 0,
    "20_29": 0,
    lt20: 0,
    tbd: 0,
  };

  const matrixMap: Record<Priority, PriorityStageRow> = {
    P0: { priority: "P0", total: 0, byStage: createEmptyStageCounts() },
    P1: { priority: "P1", total: 0, byStage: createEmptyStageCounts() },
    P2: { priority: "P2", total: 0, byStage: createEmptyStageCounts() },
  };

  for (const record of records) {
    const group = STAGE_MAP[record.stage].group;
    switch (group) {
      case "active":
        activeCount += 1;
        if (record.salaryMin > 0) {
          activeSalarySum += record.salaryMin;
          activeSalaryCount += 1;
        }
        if (record.priority === "P0") {
          p0ActiveCount += 1;
        }
        break;
      case "backlog":
        backlogCount += 1;
        break;
      case "archive":
        archiveCount += 1;
        break;
      default: {
        const _exhaustive: never = group;
        void _exhaustive;
      }
    }

    if (isUnreadHot(record)) unreadHotCount += 1;
    const rotting = getRottingInfo(record, ref);
    if (rotting.level !== "none") rottingCount += 1;
    if (rotting.level === "due") dueTodayCount += 1;
    if (rotting.isOverdue) overdueCount += 1;

    if (record.stage === "interviewing") interviewingCount += 1;
    if (record.stage === "action_now") actionNowCount += 1;
    if (record.jdSummary?.trim()) withJdCount += 1;

    stageCounts[record.stage] += 1;
    salaryTierMap[getSalaryTier(record.salaryMin)] += 1;

    incrementBucket(districtMap, classifyDistrict(record.district, record.address));
    incrementBucket(batchMap, record.batchTag?.trim() || "未分组");
    incrementBucket(sourceMap, record.sourceType?.trim() || "未知来源");

    const row = matrixMap[record.priority];
    row.total += 1;
    row.byStage[record.stage] += 1;
  }

  const avgActiveSalaryMin =
    activeSalaryCount > 0
      ? Math.round((activeSalarySum / activeSalaryCount) * 10) / 10
      : 0;

  return {
    totalCount: records.length,
    activeCount,
    backlogCount,
    archiveCount,
    unreadHotCount,
    rottingCount,
    dueTodayCount,
    overdueCount,
    interviewingCount,
    actionNowCount,
    withJdCount,
    avgActiveSalaryMin,
    p0ActiveCount,
    funnelCounts: STAGES.map((stage) => ({
      id: stage.id,
      label: stage.label,
      count: stageCounts[stage.id],
      color: stage.color,
    })),
    districtCounts: mapToSortedBuckets(districtMap),
    salaryTierCounts: SALARY_TIER_ORDER.map((tierId) => ({
      id: tierId,
      label: SALARY_TIER_META[tierId].label,
      count: salaryTierMap[tierId],
      color: SALARY_TIER_META[tierId].color,
    })),
    batchCounts: mapToSortedBuckets(batchMap),
    sourceCounts: mapToSortedBuckets(sourceMap),
    matrix: PRIORITIES.map((priority) => matrixMap[priority]),
  };
}

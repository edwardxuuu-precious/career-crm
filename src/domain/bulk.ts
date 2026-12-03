import { STAGE_MAP } from "./stages.ts";
import type { JobRecord, Priority, StageId } from "./types.ts";
import { isValidIsoDate } from "./validation.ts";

function toIdSet(ids: ReadonlySet<string> | readonly string[]): Set<string> {
  return ids instanceof Set ? new Set(ids) : new Set(ids);
}

export function applyBulkStageChange(
  records: readonly JobRecord[],
  ids: ReadonlySet<string> | readonly string[],
  nextStage: StageId,
  stamp: string
): { records: JobRecord[]; changedCount: number } {
  const idSet = toIdSet(ids);
  if (idSet.size === 0) return { records: [...records], changedCount: 0 };

  const nextMeta = STAGE_MAP[nextStage];
  const statusText = `阶段更新：已转入「${nextMeta.label}」`;
  let changedCount = 0;

  const updated = records.map((record) => {
    if (!idSet.has(record.id) || record.stage === nextStage) {
      return record;
    }
    changedCount += 1;
    const prevMeta = STAGE_MAP[record.stage];
    return {
      ...record,
      stage: nextStage,
      lastTime: stamp,
      lastStatus: statusText,
      history: [
        {
          time: stamp,
          event: `批量流转：${prevMeta.label} → ${nextMeta.label}`,
          prevTime: record.lastTime,
          prevStatus: record.lastStatus,
        },
        ...record.history,
      ],
    };
  });

  return { records: updated, changedCount };
}

export function applyBulkPriorityChange(
  records: readonly JobRecord[],
  ids: ReadonlySet<string> | readonly string[],
  priority: Priority
): { records: JobRecord[]; changedCount: number } {
  const idSet = toIdSet(ids);
  if (idSet.size === 0) return { records: [...records], changedCount: 0 };

  let changedCount = 0;
  const updated = records.map((record) => {
    if (!idSet.has(record.id) || record.priority === priority) {
      return record;
    }
    changedCount += 1;
    return {
      ...record,
      priority,
    };
  });

  return { records: updated, changedCount };
}

export function applyBulkDueDateChange(
  records: readonly JobRecord[],
  ids: ReadonlySet<string> | readonly string[],
  nextDueDate?: string
): { records: JobRecord[]; changedCount: number } {
  const idSet = toIdSet(ids);
  if (idSet.size === 0) return { records: [...records], changedCount: 0 };

  const trimmed = nextDueDate?.trim();
  const normalizedDate = trimmed && isValidIsoDate(trimmed) ? trimmed : undefined;
  let changedCount = 0;

  const updated = records.map((record) => {
    if (!idSet.has(record.id)) return record;
    if ((record.nextDueDate ?? undefined) === normalizedDate) {
      return record;
    }
    changedCount += 1;
    return {
      ...record,
      nextDueDate: normalizedDate,
    };
  });

  return { records: updated, changedCount };
}

export function applyBulkDelete(
  records: readonly JobRecord[],
  ids: ReadonlySet<string> | readonly string[]
): { records: JobRecord[]; deletedCount: number } {
  const idSet = toIdSet(ids);
  if (idSet.size === 0) return { records: [...records], deletedCount: 0 };

  const next = records.filter((record) => !idSet.has(record.id));
  return {
    records: next,
    deletedCount: records.length - next.length,
  };
}

import { diffCalendarDays, parseIsoDateParts, parseTimeKey } from "./dates.ts";
import { STAGE_MAP } from "./stages.ts";
import type { JobRecord, RottingInfo } from "./types.ts";

const UNREAD_HOT_STATUS_RE = /【未读|未读消息|新回复|对方发来/;
const UNREAD_HOT_TAG_RE = /未读急回/;

const EMPTY_ROTTING: RottingInfo = {
  level: "none",
  daysStale: 0,
  label: "",
  isOverdue: false,
};

export function isUnreadHot(record: JobRecord): boolean {
  if (STAGE_MAP[record.stage].group === "archive") {
    return false;
  }
  return (
    UNREAD_HOT_STATUS_RE.test(record.lastStatus) ||
    record.tags.some((tag) => UNREAD_HOT_TAG_RE.test(tag))
  );
}

/**
 * Compute Pipedrive-style deal rotting and due-date urgency for a record.
 */
export function getRottingInfo(record: JobRecord, now?: Date): RottingInfo {
  const stageMeta = STAGE_MAP[record.stage];
  if (stageMeta.group === "archive") {
    return EMPTY_ROTTING;
  }

  const ref = now ?? new Date();

  if (record.nextDueDate) {
    const dueParts = parseIsoDateParts(record.nextDueDate);
    if (dueParts) {
      const diffDays = diffCalendarDays(ref, dueParts);
      if (diffDays > 0) {
        return {
          level: "critical",
          daysStale: diffDays,
          label: diffDays === 1 ? "逾期 1 天" : `逾期 ${diffDays} 天`,
          isOverdue: true,
        };
      }
      if (diffDays === 0) {
        return {
          level: "due",
          daysStale: 0,
          label: "今日到期",
          isOverdue: false,
        };
      }
      // Future scheduled follow-up suppresses passive stage rotting until due.
      return EMPTY_ROTTING;
    }
  }

  if (stageMeta.rotAfterDays === undefined) {
    return EMPTY_ROTTING;
  }

  const lastMs = parseTimeKey(record.lastTime, ref);
  const nowMs = ref.getTime();
  const daysStale =
    lastMs > 0 && lastMs <= nowMs ? Math.floor((nowMs - lastMs) / 86_400_000) : 0;

  const criticalDays = stageMeta.rotCriticalDays ?? stageMeta.rotAfterDays * 2;
  if (daysStale >= criticalDays) {
    return {
      level: "critical",
      daysStale,
      label: `停滞 ${daysStale} 天`,
      isOverdue: false,
    };
  }

  if (daysStale >= stageMeta.rotAfterDays) {
    return {
      level: "warning",
      daysStale,
      label: `停滞 ${daysStale} 天`,
      isOverdue: false,
    };
  }

  return EMPTY_ROTTING;
}

export function isRottingOrDue(record: JobRecord, now?: Date): boolean {
  return getRottingInfo(record, now).level !== "none";
}

export function getEffectiveNextAction(record: JobRecord): string {
  const custom = record.nextAction?.trim();
  if (custom) return custom;

  switch (record.stage) {
    case "action_now":
      return "回复最新消息并推进";
    case "interviewing":
      return "准备下一轮面试与复盘";
    case "resume_review":
      return "跟进业务部门初筛进展";
    case "read_waiting":
      return "发 48h 二次破冰话术";
    case "sent_unread":
      return "等待查收或换通道触达";
    case "todo_apply":
      return "核对在招岗位并发脱敏首触";
    case "low_salary_hold":
    case "rejected":
    case "ignored_off":
      return "已归档";
    default: {
      const _exhaustive: never = record.stage;
      return _exhaustive;
    }
  }
}

export function getUrgencyScore(record: JobRecord, now?: Date): number {
  const ref = now ?? new Date();
  const priorityBonus =
    record.priority === "P0" ? 60 : record.priority === "P1" ? 30 : 0;
  const lastMs = parseTimeKey(record.lastTime, ref);
  const recencyTiebreaker = lastMs > 0 ? Math.min(0.99, lastMs / 1e14) : 0;

  if (STAGE_MAP[record.stage].group === "archive") {
    return -1000 + priorityBonus + recencyTiebreaker;
  }

  let score = priorityBonus + recencyTiebreaker;
  if (isUnreadHot(record)) {
    score += 1000;
  }

  const rotting = getRottingInfo(record, ref);
  if (rotting.isOverdue) {
    score += 800;
  } else if (rotting.level === "due") {
    score += 550;
  } else if (rotting.level === "critical") {
    score += 350;
  } else if (rotting.level === "warning") {
    score += 200;
  }

  if (record.stage === "interviewing") {
    score += 650;
  } else if (record.stage === "action_now") {
    score += 500;
  }

  return score;
}

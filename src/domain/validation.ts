import type { DataFilePayload, JobRecord, WorkspaceConfig } from "./types.ts";

export const DEFAULT_WORKSPACE_CONFIG: WorkspaceConfig = {
  appTitle: "求职管理",
  profileTagline: "本地优先求职漏斗 · 点击「作战手册」自定义个人定位与面试策略",
  snapshotLabel: "演示数据集",
  battlePlan: [],
};

export function normalizeJobRecord(_raw: unknown, _index = 0): JobRecord {
  throw new Error("Not implemented: normalizeJobRecord");
}

export function parseDataFilePayload(_raw: unknown): DataFilePayload {
  throw new Error("Not implemented: parseDataFilePayload");
}

export function formatNowStamp(_date?: Date): string {
  throw new Error("Not implemented: formatNowStamp");
}

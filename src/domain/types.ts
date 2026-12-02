export type StageId =
  | "interviewing"
  | "action_now"
  | "resume_review"
  | "read_waiting"
  | "sent_unread"
  | "todo_apply"
  | "low_salary_hold"
  | "rejected"
  | "ignored_off";

export type StageGroup = "active" | "backlog" | "archive";

export type Priority = "P0" | "P1" | "P2";

export interface StageMeta {
  id: StageId;
  label: string;
  group: StageGroup;
  color: string;
  bg: string;
  border: string;
  nextStage?: StageId;
  nextLabel?: string;
  description: string;
}

export interface HistoryEntry {
  time: string;
  event: string;
  prevTime?: string;
  prevStatus?: string;
}

export interface DueDiligenceChecks {
  money?: boolean;
  product?: boolean;
  ammo?: boolean;
  authority?: boolean;
}

export interface JobRecord {
  id: string;
  company: string;
  role: string;
  salary: string;
  salaryMin: number;
  district: string;
  address: string;
  stage: StageId;
  priority: Priority;
  fundingScale: string;
  recruiter: string;
  resumeVer: string;
  lastTime: string;
  lastStatus: string;
  history: HistoryEntry[];
  strategy: string;
  scriptLabel: string;
  script: string;
  url: string;
  tags: string[];
  notes?: string;
  checks?: DueDiligenceChecks;
  jdSummary?: string;
  pitchAngle?: string;
  interviewDetails?: string[];
  sourceType?: string;
  batchTag?: string;
}

export interface BattlePlanSection {
  title: string;
  items: string[];
}

export interface WorkspaceConfig {
  appTitle: string;
  profileTagline: string;
  snapshotLabel: string;
  battlePlan?: BattlePlanSection[];
  privacyKeywords?: string[];
}

export interface DataFilePayload {
  version: number;
  config: WorkspaceConfig;
  records: JobRecord[];
}

export type StorageMode = "local" | "demo" | "browser";

export interface StoreReadResult {
  mode: "local" | "demo";
  payload: DataFilePayload;
}

export type ViewMode = "focus" | "kanban" | "table" | "insights";

export type KanbanScope = "active5" | "with_backlog6" | "all9";

export type SalaryTierId = "40plus" | "30_39" | "20_29" | "lt20" | "tbd";

export type SalaryFilter = "all" | SalaryTierId;

export type SortField = "priority" | "time" | "salary" | "company";

export type SortDir = "asc" | "desc";

export interface FilterState {
  search: string;
  stage: StageId | "all";
  onlyActive: boolean;
  unreadOnly: boolean;
  backlogOnly: boolean;
  hasJdOnly: boolean;
  batch: string;
  district: string;
  priority: Priority | "all";
  salary: SalaryFilter;
  sortBy: SortField;
  sortDir: SortDir;
}

export interface CountBucket<T extends string = string> {
  id: T;
  label: string;
  count: number;
  color?: string;
}

export interface PriorityStageRow {
  priority: Priority;
  total: number;
  byStage: Record<StageId, number>;
}

export interface InsightsSummary {
  totalCount: number;
  activeCount: number;
  backlogCount: number;
  archiveCount: number;
  unreadHotCount: number;
  interviewingCount: number;
  actionNowCount: number;
  withJdCount: number;
  avgActiveSalaryMin: number;
  p0ActiveCount: number;
  funnelCounts: CountBucket<StageId>[];
  districtCounts: CountBucket[];
  salaryTierCounts: CountBucket<SalaryTierId>[];
  batchCounts: CountBucket[];
  sourceCounts: CountBucket[];
  matrix: PriorityStageRow[];
}

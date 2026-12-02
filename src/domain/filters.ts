import type {
  FilterState,
  JobRecord,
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

export function classifyDistrict(_district: string, _address = ""): string {
  throw new Error("Not implemented: classifyDistrict");
}

export function parseTimeKey(_timeStr: string, _referenceDate?: Date): number {
  throw new Error("Not implemented: parseTimeKey");
}

export function isUnreadHot(_record: JobRecord): boolean {
  throw new Error("Not implemented: isUnreadHot");
}

export function getSalaryTier(_salaryMin: number): SalaryTierId {
  throw new Error("Not implemented: getSalaryTier");
}

export function matchesSalary(_salaryMin: number, _filter: SalaryFilter): boolean {
  throw new Error("Not implemented: matchesSalary");
}

export function isDefaultFilter(_filter: FilterState): boolean {
  throw new Error("Not implemented: isDefaultFilter");
}

export function getFilterOptions(_records: readonly JobRecord[]): {
  batches: string[];
  districts: string[];
} {
  throw new Error("Not implemented: getFilterOptions");
}

export function filterRecords(
  _records: readonly JobRecord[],
  _filter: FilterState
): JobRecord[] {
  throw new Error("Not implemented: filterRecords");
}

export function sortRecords(
  _records: readonly JobRecord[],
  _sortBy: FilterState["sortBy"],
  _sortDir: FilterState["sortDir"]
): JobRecord[] {
  throw new Error("Not implemented: sortRecords");
}

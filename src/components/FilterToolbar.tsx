import { ArrowDown, ArrowUp, RotateCcw } from "lucide-react";
import { isDefaultFilter } from "../domain/filters.ts";
import { PRIORITIES, STAGE_MAP } from "../domain/stages.ts";
import type {
  FilterState,
  Priority,
  SalaryFilter,
  SortField,
  ViewMode,
} from "../domain/types.ts";

interface FilterToolbarProps {
  view: ViewMode;
  onViewChange: (view: ViewMode) => void;
  filter: FilterState;
  onUpdateFilter: (patch: Partial<FilterState>) => void;
  onResetFilter: () => void;
  filterOptions: { batches: string[]; districts: string[] };
  filteredCount: number;
  totalCount: number;
}

const VIEW_TABS: readonly { id: ViewMode; label: string; kbd: string }[] = [
  { id: "focus", label: "今日聚焦", kbd: "1" },
  { id: "kanban", label: "漏斗看板", kbd: "2" },
  { id: "table", label: "明细表格", kbd: "3" },
  { id: "insights", label: "数据总览", kbd: "4" },
];

const SALARY_OPTIONS: readonly { value: SalaryFilter; label: string }[] = [
  { value: "all", label: "全部薪资" },
  { value: "40plus", label: "≥40K" },
  { value: "30_39", label: "30–39K" },
  { value: "20_29", label: "20–29K" },
  { value: "lt20", label: "<20K" },
  { value: "tbd", label: "待核" },
];

const SORT_OPTIONS: readonly { value: SortField; label: string }[] = [
  { value: "priority", label: "优先级" },
  { value: "time", label: "更新时间" },
  { value: "salary", label: "起薪" },
  { value: "company", label: "公司名" },
];

export function FilterToolbar({
  view,
  onViewChange,
  filter,
  onUpdateFilter,
  onResetFilter,
  filterOptions,
  filteredCount,
  totalCount,
}: FilterToolbarProps) {
  const showReset = !isDefaultFilter(filter);

  const toggleBacklogOnly = () => {
    const next = !filter.backlogOnly;
    if (next) {
      onUpdateFilter({
        backlogOnly: true,
        onlyActive: false,
        stage: filter.stage !== "all" && filter.stage !== "todo_apply" ? "all" : filter.stage,
      });
    } else {
      onUpdateFilter({ backlogOnly: false });
    }
  };

  const toggleOnlyActive = () => {
    const next = !filter.onlyActive;
    if (next) {
      const stageIsNonActive =
        filter.stage !== "all" && STAGE_MAP[filter.stage].group !== "active";
      onUpdateFilter({
        onlyActive: true,
        backlogOnly: false,
        stage: stageIsNonActive ? "all" : filter.stage,
      });
    } else {
      onUpdateFilter({ onlyActive: false });
    }
  };

  return (
    <section className="panel filter-toolbar" aria-label="视图切换与筛选工具栏">
      <div className="toolbar-row">
        <div className="segmented" role="tablist" aria-label="工作台视图">
          {VIEW_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={view === tab.id}
              className={`seg-btn ${view === tab.id ? "active" : ""}`}
              onClick={() => onViewChange(tab.id)}
            >
              <span>{tab.label}</span>
              <span className="seg-kbd tabular-nums">{tab.kbd}</span>
            </button>
          ))}
        </div>

        <div className="toolbar-meta">
          <span className="filter-summary tabular-nums">
            显示 <strong>{filteredCount}</strong> / {totalCount} 家
          </span>
          {showReset ? (
            <button
              type="button"
              className="btn btn-sm"
              onClick={onResetFilter}
            >
              <RotateCcw size={13} />
              <span>重置筛选</span>
            </button>
          ) : null}
        </div>
      </div>

      <div className="toolbar-row">
        <div className="toggle-chip-group">
          <button
            type="button"
            className={`toggle-chip ${filter.unreadOnly ? "hot-active" : ""}`}
            aria-pressed={filter.unreadOnly}
            onClick={() => onUpdateFilter({ unreadOnly: !filter.unreadOnly })}
          >
            <span>未读急回</span>
          </button>
          <button
            type="button"
            className={`toggle-chip ${filter.backlogOnly ? "active" : ""}`}
            aria-pressed={filter.backlogOnly}
            onClick={toggleBacklogOnly}
          >
            <span>待投递</span>
          </button>
          <button
            type="button"
            className={`toggle-chip ${filter.onlyActive ? "active" : ""}`}
            aria-pressed={filter.onlyActive}
            onClick={toggleOnlyActive}
          >
            <span>仅活跃池</span>
          </button>
          <button
            type="button"
            className={`toggle-chip ${filter.hasJdOnly ? "active" : ""}`}
            aria-pressed={filter.hasJdOnly}
            onClick={() => onUpdateFilter({ hasJdOnly: !filter.hasJdOnly })}
          >
            <span>有 JD</span>
          </button>
        </div>

        <div className="select-group">
          <select
            className="filter-select"
            aria-label="筛选批次"
            value={filter.batch}
            onChange={(e) => onUpdateFilter({ batch: e.target.value })}
          >
            <option value="all">全部批次</option>
            {filterOptions.batches.map((batch) => (
              <option key={batch} value={batch}>
                {batch}
              </option>
            ))}
          </select>

          <select
            className="filter-select"
            aria-label="筛选区域"
            value={filter.district}
            onChange={(e) => onUpdateFilter({ district: e.target.value })}
          >
            <option value="all">全部区域</option>
            {filterOptions.districts.map((district) => (
              <option key={district} value={district}>
                {district}
              </option>
            ))}
          </select>

          <select
            className="filter-select"
            aria-label="筛选优先级"
            value={filter.priority}
            onChange={(e) => {
              const val = e.target.value;
              const priority: Priority | "all" =
                val === "P0" || val === "P1" || val === "P2" ? val : "all";
              onUpdateFilter({ priority });
            }}
          >
            <option value="all">全部优先级</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            className="filter-select"
            aria-label="筛选起薪区间"
            value={filter.salary}
            onChange={(e) => {
              const val = e.target.value;
              const valid = SALARY_OPTIONS.find((opt) => opt.value === val);
              onUpdateFilter({ salary: valid ? valid.value : "all" });
            }}
          >
            {SALARY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <div className="sort-group">
            <select
              className="filter-select"
              aria-label="排序字段"
              value={filter.sortBy}
              onChange={(e) => {
                const val = e.target.value;
                const valid = SORT_OPTIONS.find((opt) => opt.value === val);
                if (valid) {
                  onUpdateFilter({ sortBy: valid.value });
                }
              }}
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  排序：{opt.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() =>
                onUpdateFilter({
                  sortDir: filter.sortDir === "asc" ? "desc" : "asc",
                })
              }
              title={filter.sortDir === "asc" ? "当前升序，点击切换降序" : "当前降序，点击切换升序"}
              aria-label="切换排序方向"
            >
              {filter.sortDir === "asc" ? <ArrowUp size={13} /> : <ArrowDown size={13} />}
              <span>{filter.sortDir === "asc" ? "升序" : "降序"}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

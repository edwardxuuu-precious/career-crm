import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import {
  BarChart3,
  Filter,
  Inbox,
  Kanban,
  Menu,
  Search,
  Table2,
  X,
} from "lucide-react";
import { isDefaultFilter } from "../domain/filters.ts";
import { getSmartListPreset } from "../domain/smartLists.ts";
import { isPriority, isStageId, PRIORITIES, STAGE_MAP, STAGES } from "../domain/stages.ts";
import type {
  FilterState,
  SalaryFilter,
  SmartListId,
  SortField,
  ViewMode,
} from "../domain/types.ts";

interface HeaderBarProps {
  view: ViewMode;
  activeSmartList: SmartListId | null;
  filter: FilterState;
  filterOptions: { batches: string[]; districts: string[] };
  filteredCount: number;
  totalCount: number;
  saving: boolean;
  saveError: string | null;
  searchInputRef: RefObject<HTMLInputElement | null>;
  onOpenMobileSidebar: () => void;
  onViewChange: (view: ViewMode) => void;
  onUpdateFilter: (patch: Partial<FilterState>) => void;
  onResetFilter: () => void;
  onOpenCommandPalette: () => void;
}

const VIEW_TABS: readonly {
  id: ViewMode;
  label: string;
  icon: typeof Inbox;
}[] = [
  { id: "inbox", label: "收件箱", icon: Inbox },
  { id: "table", label: "列表", icon: Table2 },
  { id: "kanban", label: "看板", icon: Kanban },
  { id: "insights", label: "分析", icon: BarChart3 },
];

const VIEW_TITLES: Record<ViewMode, string> = {
  inbox: "今日收件箱",
  table: "全部机会",
  kanban: "管道看板",
  insights: "漏斗分析",
};

const SALARY_LABELS: Record<SalaryFilter, string> = {
  all: "全部薪资",
  "30plus": "起薪 ≥30K",
  "40plus": "≥40K",
  "30_39": "30-39K",
  "20_29": "20-29K",
  lt20: "<20K",
  tbd: "面议/待定",
};

const SORT_OPTIONS: readonly { id: SortField; label: string }[] = [
  { id: "urgency", label: "紧急度" },
  { id: "priority", label: "优先级" },
  { id: "time", label: "最新动态" },
  { id: "salary", label: "起薪" },
  { id: "company", label: "公司名" },
];

function isSalaryFilterValue(value: string): value is SalaryFilter {
  return value in SALARY_LABELS;
}

function isSortFieldValue(value: string): value is SortField {
  return SORT_OPTIONS.some((item) => item.id === value);
}

interface FilterPill {
  key: string;
  label: string;
  onRemove: () => void;
}

export function HeaderBar({
  view,
  activeSmartList,
  filter,
  filterOptions,
  filteredCount,
  totalCount,
  saving,
  saveError,
  searchInputRef,
  onOpenMobileSidebar,
  onViewChange,
  onUpdateFilter,
  onResetFilter,
  onOpenCommandPalette,
}: HeaderBarProps) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!popoverOpen) return;
    const handleMouseDown = (event: MouseEvent) => {
      if (
        popoverRef.current &&
        event.target instanceof Node &&
        !popoverRef.current.contains(event.target)
      ) {
        setPopoverOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPopoverOpen(false);
      }
    };
    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [popoverOpen]);

  const title = activeSmartList
    ? getSmartListPreset(activeSmartList).label
    : VIEW_TITLES[view];

  const activePills: FilterPill[] = [];
  if (filter.search.trim()) {
    activePills.push({
      key: "search",
      label: `搜索: ${filter.search.trim()}`,
      onRemove: () => onUpdateFilter({ search: "" }),
    });
  }
  if (filter.stage !== "all" && !(activeSmartList && filter.stage === activeSmartList)) {
    activePills.push({
      key: "stage",
      label: `阶段: ${STAGE_MAP[filter.stage].label}`,
      onRemove: () => onUpdateFilter({ stage: "all" }),
    });
  }
  if (filter.onlyActive && activeSmartList !== "inbox_priority") {
    activePills.push({
      key: "onlyActive",
      label: "仅活跃",
      onRemove: () => onUpdateFilter({ onlyActive: false }),
    });
  }
  if (filter.unreadOnly && activeSmartList !== "unread_hot") {
    activePills.push({
      key: "unreadOnly",
      label: "未读急回",
      onRemove: () => onUpdateFilter({ unreadOnly: false }),
    });
  }
  if (filter.rottingOnly && activeSmartList !== "rotting") {
    activePills.push({
      key: "rottingOnly",
      label: "停滞/到期",
      onRemove: () => onUpdateFilter({ rottingOnly: false }),
    });
  }
  if (filter.backlogOnly && filter.stage !== "todo_apply" && activeSmartList !== "todo_apply") {
    activePills.push({
      key: "backlogOnly",
      label: "待投递",
      onRemove: () => onUpdateFilter({ backlogOnly: false, stage: "all" }),
    });
  }
  if (filter.onlyArchive && activeSmartList !== "archive") {
    activePills.push({
      key: "onlyArchive",
      label: "已归档",
      onRemove: () => onUpdateFilter({ onlyArchive: false }),
    });
  }
  if (filter.hasJdOnly) {
    activePills.push({
      key: "hasJdOnly",
      label: "含 JD",
      onRemove: () => onUpdateFilter({ hasJdOnly: false }),
    });
  }
  if (filter.batch !== "all") {
    activePills.push({
      key: "batch",
      label: `批次: ${filter.batch}`,
      onRemove: () => onUpdateFilter({ batch: "all" }),
    });
  }
  if (filter.district !== "all") {
    activePills.push({
      key: "district",
      label: `区域: ${filter.district}`,
      onRemove: () => onUpdateFilter({ district: "all" }),
    });
  }
  if (filter.priority !== "all") {
    activePills.push({
      key: "priority",
      label: filter.priority,
      onRemove: () => onUpdateFilter({ priority: "all" }),
    });
  }
  if (filter.salary !== "all") {
    activePills.push({
      key: "salary",
      label: SALARY_LABELS[filter.salary],
      onRemove: () => onUpdateFilter({ salary: "all" }),
    });
  }

  const hasCustomFilter = !isDefaultFilter(filter);

  return (
    <header className="crm-topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="icon-btn mobile-menu-btn"
          onClick={onOpenMobileSidebar}
          aria-label="打开导航菜单"
        >
          <Menu size={15} />
        </button>

        <h2 className="topbar-title">{title}</h2>

        <span className="topbar-count tabular-nums">
          {filteredCount === totalCount
            ? `${totalCount} 家`
            : `${filteredCount} / ${totalCount}`}
        </span>

        {activePills.length > 0 ? (
          <div className="active-filter-pills">
            {activePills.map((pill) => (
              <button
                key={pill.key}
                type="button"
                className="filter-pill-chip"
                onClick={pill.onRemove}
                title="点击移除该筛选"
              >
                <span>{pill.label}</span>
                <X size={11} />
              </button>
            ))}
          </div>
        ) : null}

        {saving ? (
          <span className="save-pill">保存中…</span>
        ) : saveError ? (
          <span className="save-pill error" title={saveError}>
            {saveError}
          </span>
        ) : null}
      </div>

      <div className="topbar-right">
        <div className="segmented" role="tablist" aria-label="视图切换">
          {VIEW_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = view === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`seg-btn ${active ? "active" : ""}`}
                onClick={() => onViewChange(tab.id)}
              >
                <Icon size={13} />
                <span className="seg-label">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="topbar-search-wrap">
          <Search size={13} className="topbar-search-icon" aria-hidden="true" />
          <input
            ref={searchInputRef}
            type="text"
            className="topbar-search-input"
            value={filter.search}
            onChange={(e) => onUpdateFilter({ search: e.target.value })}
            placeholder="过滤当前列表…"
            aria-label="快速过滤"
          />
          {filter.search ? (
            <button
              type="button"
              className="topbar-search-clear"
              onClick={() => onUpdateFilter({ search: "" })}
              aria-label="清空搜索"
            >
              <X size={11} />
            </button>
          ) : null}
        </div>

        <div className="filter-popover-wrap" ref={popoverRef}>
          <button
            type="button"
            className={`btn btn-sm ${
              popoverOpen || activePills.length > 0 ? "btn-active" : ""
            }`}
            onClick={() => setPopoverOpen((prev) => !prev)}
            aria-expanded={popoverOpen}
          >
            <Filter size={13} />
            <span>筛选</span>
            {activePills.length > 0 ? (
              <span className="tabular-nums">({activePills.length})</span>
            ) : null}
          </button>

          {popoverOpen ? (
            <div className="filter-popover" role="dialog" aria-label="高级筛选与排序">
              <div className="popover-head">
                <span>筛选与排序</span>
                {hasCustomFilter ? (
                  <button
                    type="button"
                    className="btn btn-xs btn-ghost"
                    onClick={() => {
                      onResetFilter();
                      setPopoverOpen(false);
                    }}
                  >
                    重置全部
                  </button>
                ) : null}
              </div>

              <div className="popover-grid">
                <div className="popover-field">
                  <label htmlFor="flt-stage">阶段</label>
                  <select
                    id="flt-stage"
                    className="filter-select"
                    value={filter.stage}
                    onChange={(e) => {
                      const val = e.target.value;
                      onUpdateFilter({
                        stage: isStageId(val) ? val : "all",
                        onlyActive: false,
                        backlogOnly: false,
                        onlyArchive: false,
                      });
                    }}
                  >
                    <option value="all">全部阶段</option>
                    {STAGES.map((stage) => (
                      <option key={stage.id} value={stage.id}>
                        {stage.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="popover-field">
                  <label htmlFor="flt-priority">优先级</label>
                  <select
                    id="flt-priority"
                    className="filter-select"
                    value={filter.priority}
                    onChange={(e) => {
                      const val = e.target.value;
                      onUpdateFilter({
                        priority: isPriority(val) ? val : "all",
                      });
                    }}
                  >
                    <option value="all">全部优先级</option>
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="popover-field">
                  <label htmlFor="flt-district">区域</label>
                  <select
                    id="flt-district"
                    className="filter-select"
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
                </div>

                <div className="popover-field">
                  <label htmlFor="flt-batch">批次</label>
                  <select
                    id="flt-batch"
                    className="filter-select"
                    value={filter.batch}
                    onChange={(e) => onUpdateFilter({ batch: e.target.value })}
                  >
                    <option value="all">全部批次</option>
                    {filterOptions.batches.map((batch) => (
                      <option key={batch} value={batch}>
                        {batch}
                      </option>
                    ))}
                    <option value="未分组">未分组</option>
                  </select>
                </div>

                <div className="popover-field">
                  <label htmlFor="flt-salary">薪资区间</label>
                  <select
                    id="flt-salary"
                    className="filter-select"
                    value={filter.salary}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (isSalaryFilterValue(val)) {
                        onUpdateFilter({ salary: val });
                      }
                    }}
                  >
                    {Object.entries(SALARY_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="popover-field">
                  <label htmlFor="flt-sort">排序方式</label>
                  <div style={{ display: "flex", gap: "4px" }}>
                    <select
                      id="flt-sort"
                      className="filter-select"
                      style={{ flex: 1 }}
                      value={filter.sortBy}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (isSortFieldValue(val)) {
                          onUpdateFilter({
                            sortBy: val,
                            sortDir:
                              val === "urgency" || val === "salary" || val === "time"
                                ? "desc"
                                : "asc",
                          });
                        }
                      }}
                    >
                      {SORT_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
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
                      title={filter.sortDir === "asc" ? "当前升序" : "当前降序"}
                    >
                      {filter.sortDir === "asc" ? "↑" : "↓"}
                    </button>
                  </div>
                </div>
              </div>

              <div className="toggle-chip-group">
                <button
                  type="button"
                  className={`toggle-chip ${filter.unreadOnly ? "hot-active" : ""}`}
                  onClick={() =>
                    onUpdateFilter({ unreadOnly: !filter.unreadOnly })
                  }
                >
                  未读急回
                </button>
                <button
                  type="button"
                  className={`toggle-chip ${filter.rottingOnly ? "active" : ""}`}
                  onClick={() =>
                    onUpdateFilter({ rottingOnly: !filter.rottingOnly })
                  }
                >
                  停滞/到期
                </button>
                <button
                  type="button"
                  className={`toggle-chip ${filter.onlyActive ? "active" : ""}`}
                  onClick={() =>
                    onUpdateFilter({
                      onlyActive: !filter.onlyActive,
                      backlogOnly: false,
                      onlyArchive: false,
                    })
                  }
                >
                  仅活跃
                </button>
                <button
                  type="button"
                  className={`toggle-chip ${filter.hasJdOnly ? "active" : ""}`}
                  onClick={() => onUpdateFilter({ hasJdOnly: !filter.hasJdOnly })}
                >
                  仅含 JD
                </button>
              </div>
            </div>
          ) : null}
        </div>

        <button
          type="button"
          className="btn btn-sm"
          onClick={onOpenCommandPalette}
          title="打开命令面板 (⌘K)"
        >
          <kbd className="kbd-hint">⌘K</kbd>
        </button>
      </div>
    </header>
  );
}

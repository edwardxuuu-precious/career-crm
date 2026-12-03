import { useEffect, useRef, useState } from "react";
import { Check, Copy, ExternalLink, PanelRightOpen } from "lucide-react";
import { getCompanyAvatar } from "../domain/avatar.ts";
import { classifyDistrict } from "../domain/filters.ts";
import { getEffectiveNextAction, getRottingInfo, isUnreadHot } from "../domain/rotting.ts";
import { isPriority, isStageId, PRIORITIES, STAGE_MAP, STAGES } from "../domain/stages.ts";
import type {
  FilterState,
  JobRecord,
  Priority,
  SortField,
  StageId,
} from "../domain/types.ts";
import type { UpdateJobOptions } from "../state/useCareerStore.ts";
import { BulkActionBar } from "./BulkActionBar.tsx";
import {
  copyTextToClipboard,
  formatCompactRottingLabel,
  formatCompactTime,
  getSafeExternalUrl,
} from "./uiHelpers.ts";

interface TableViewProps {
  records: JobRecord[];
  filter: FilterState;
  selectedIds: ReadonlySet<string>;
  onUpdateFilter: (patch: Partial<FilterState>) => void;
  onResetFilter: () => void;
  onChangeStage: (id: string, nextStage: StageId) => void;
  onUpdateRecord: (
    id: string,
    patch: Partial<JobRecord>,
    options?: UpdateJobOptions
  ) => void;
  onOpenDetail: (id: string) => void;
  onCopySuccess?: (company: string) => void;
  onToggleSelect: (id: string) => void;
  onSelectMany: (ids: readonly string[], mode?: "set" | "add" | "remove") => void;
  onClearSelection: () => void;
  onBulkChangeStage: (ids: readonly string[] | ReadonlySet<string>, nextStage: StageId) => void;
  onBulkChangePriority: (
    ids: readonly string[] | ReadonlySet<string>,
    priority: Priority
  ) => void;
  onBulkSetDueDate: (
    ids: readonly string[] | ReadonlySet<string>,
    nextDueDate?: string
  ) => void;
  onBulkDelete: (ids: readonly string[] | ReadonlySet<string>) => void;
}

interface SalaryDraft {
  id: string;
  salary: string;
  salaryMin: string;
}

export function TableView({
  records,
  filter,
  selectedIds,
  onUpdateFilter,
  onResetFilter,
  onChangeStage,
  onUpdateRecord,
  onOpenDetail,
  onCopySuccess,
  onToggleSelect,
  onSelectMany,
  onClearSelection,
  onBulkChangeStage,
  onBulkChangePriority,
  onBulkSetDueDate,
  onBulkDelete,
}: TableViewProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [salaryDraft, setSalaryDraft] = useState<SalaryDraft | null>(null);
  const selectAllRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!copiedId) return;
    const timer = window.setTimeout(() => setCopiedId(null), 1600);
    return () => window.clearTimeout(timer);
  }, [copiedId]);

  const visibleIds = records.map((r) => r.id);
  const selectedVisibleCount = visibleIds.filter((id) => selectedIds.has(id)).length;
  const allVisibleSelected =
    records.length > 0 && selectedVisibleCount === records.length;
  const someVisibleSelected =
    selectedVisibleCount > 0 && selectedVisibleCount < records.length;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someVisibleSelected;
    }
  }, [someVisibleSelected]);

  const handleSortClick = (field: SortField) => {
    if (filter.sortBy === field) {
      onUpdateFilter({ sortDir: filter.sortDir === "asc" ? "desc" : "asc" });
    } else {
      onUpdateFilter({
        sortBy: field,
        sortDir:
          field === "urgency" || field === "salary" || field === "time"
            ? "desc"
            : "asc",
      });
    }
  };

  const renderSortArrow = (field: SortField) => {
    if (filter.sortBy !== field) return null;
    return <span aria-hidden="true">{filter.sortDir === "asc" ? "↑" : "↓"}</span>;
  };

  const handleCopy = async (record: JobRecord) => {
    const ok = await copyTextToClipboard(record.script);
    if (ok) {
      setCopiedId(record.id);
      onCopySuccess?.(record.company);
    }
  };

  const commitSalaryDraft = () => {
    if (!salaryDraft) return;
    const parsedMin = Number(salaryDraft.salaryMin);
    onUpdateRecord(
      salaryDraft.id,
      {
        salary: salaryDraft.salary.trim() || "面议",
        salaryMin: Number.isFinite(parsedMin) ? Math.max(0, parsedMin) : 0,
      },
      { recordUndo: true, undoLabel: "撤销行内修改薪资" }
    );
    setSalaryDraft(null);
  };

  if (records.length === 0) {
    return (
      <section className="empty-state">
        <h3>当前筛选条件下暂无机会</h3>
        <p>请调整右上角筛选条件，或切换左侧智能视图。</p>
        <button type="button" className="btn btn-sm" onClick={onResetFilter}>
          重置全部筛选
        </button>
      </section>
    );
  }

  return (
    <>
      <section className="table-view-wrap" aria-label="机会列表">
        <table className="data-table">
          <colgroup>
            <col style={{ width: "40px" }} />
            <col style={{ width: "30%" }} />
            <col style={{ width: "126px" }} />
            <col style={{ width: "130px" }} />
            <col style={{ width: "76px" }} />
            <col />
            <col style={{ width: "88px" }} />
          </colgroup>
          <thead>
            <tr>
              <th style={{ width: "40px", textAlign: "center" }}>
                <input
                  ref={selectAllRef}
                  type="checkbox"
                  checked={allVisibleSelected}
                  onChange={() =>
                    onSelectMany(visibleIds, allVisibleSelected ? "remove" : "add")
                  }
                  aria-label="全选当前列表"
                />
              </th>
              <th>
                <button
                  type="button"
                  className={`th-sort-btn ${filter.sortBy === "company" ? "active" : ""}`}
                  onClick={() => handleSortClick("company")}
                >
                  <span>公司与岗位</span>
                  {renderSortArrow("company")}
                </button>
              </th>
              <th>阶段</th>
              <th>
                <button
                  type="button"
                  className={`th-sort-btn ${filter.sortBy === "salary" ? "active" : ""}`}
                  onClick={() => handleSortClick("salary")}
                >
                  <span>薪资</span>
                  {renderSortArrow("salary")}
                </button>
              </th>
              <th>区域</th>
              <th>
                <button
                  type="button"
                  className={`th-sort-btn ${
                    filter.sortBy === "urgency" || filter.sortBy === "time" ? "active" : ""
                  }`}
                  onClick={() => handleSortClick("urgency")}
                >
                  <span>最新动态与提醒</span>
                  {renderSortArrow(filter.sortBy === "time" ? "time" : "urgency")}
                </button>
              </th>
              <th style={{ width: "88px", textAlign: "right" }}>操作</th>
            </tr>
          </thead>

          <tbody>
            {records.map((record) => {
              const selected = selectedIds.has(record.id);
              const hot = isUnreadHot(record);
              const rotting = getRottingInfo(record);
              const stageMeta = STAGE_MAP[record.stage];
              const avatar = getCompanyAvatar(record.company);
              const district = classifyDistrict(record.district, record.address);
              const safeUrl = getSafeExternalUrl(record.url);
              const isEditingSalary = salaryDraft?.id === record.id;

              const statusText =
                record.lastStatus.trim() || getEffectiveNextAction(record);
              const reminderText =
                rotting.level !== "none"
                  ? formatCompactRottingLabel(rotting)
                  : record.nextDueDate
                    ? record.nextDueDate.slice(5)
                    : formatCompactTime(record.lastTime);
              const reminderClass = rotting.isOverdue
                ? "overdue"
                : rotting.level !== "none"
                  ? "rotting"
                  : "";

              return (
                <tr
                  key={record.id}
                  className={selected ? "row-selected" : ""}
                  onClick={() => onOpenDetail(record.id)}
                >
                  <td
                    style={{ textAlign: "center" }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => onToggleSelect(record.id)}
                      aria-label={`选择 ${record.company}`}
                    />
                  </td>

                  <td>
                    <div className="table-cell-company">
                      <span
                        className="company-avatar sm"
                        style={{ backgroundColor: avatar.bg, color: avatar.fg }}
                        aria-hidden="true"
                      >
                        {avatar.initials}
                      </span>
                      <div className="table-company-text">
                        <div className="table-company-name">
                          {hot ? <span className="signal-dot hot" title="未读" /> : null}
                          <span>{record.company}</span>
                        </div>
                        <span className="table-role-sub" title={record.role}>
                          {record.role}
                        </span>
                      </div>
                    </div>
                  </td>

                  <td style={{ whiteSpace: "nowrap" }} onClick={(e) => e.stopPropagation()}>
                    <div className="table-stage-pill">
                      <span
                        className="stage-dot"
                        style={{ backgroundColor: stageMeta.color }}
                      />
                      <select
                        className="table-stage-select"
                        aria-label={`${record.company} 阶段`}
                        value={record.stage}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (isStageId(val)) {
                            onChangeStage(record.id, val);
                          }
                        }}
                      >
                        {STAGES.map((stage) => (
                          <option key={stage.id} value={stage.id}>
                            {stage.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </td>

                  <td onClick={(e) => e.stopPropagation()}>
                    {isEditingSalary && salaryDraft ? (
                      <div
                        className="table-salary-edit"
                        onBlur={(e) => {
                          if (!e.currentTarget.contains(e.relatedTarget)) {
                            commitSalaryDraft();
                          }
                        }}
                      >
                        <input
                          type="text"
                          autoFocus
                          style={{ width: "76px" }}
                          value={salaryDraft.salary}
                          onChange={(e) =>
                            setSalaryDraft({ ...salaryDraft, salary: e.target.value })
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter") commitSalaryDraft();
                            if (e.key === "Escape") setSalaryDraft(null);
                          }}
                          aria-label="编辑薪资展示"
                        />
                        <input
                          type="number"
                          min={0}
                          style={{ width: "40px" }}
                          value={salaryDraft.salaryMin}
                          onChange={(e) =>
                            setSalaryDraft({ ...salaryDraft, salaryMin: e.target.value })
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter") commitSalaryDraft();
                            if (e.key === "Escape") setSalaryDraft(null);
                          }}
                          aria-label="编辑起薪下限"
                        />
                      </div>
                    ) : (
                      <div className="table-salary-cell">
                        <button
                          type="button"
                          className="table-salary-btn tabular-nums"
                          style={{
                            color:
                              record.salaryMin >= 30
                                ? "var(--text-primary)"
                                : "var(--text-secondary)",
                          }}
                          onClick={() =>
                            setSalaryDraft({
                              id: record.id,
                              salary: record.salary,
                              salaryMin: String(record.salaryMin),
                            })
                          }
                          title="点击行内编辑薪资"
                        >
                          {record.salary}
                        </button>
                        <select
                          className={`table-prio-select ${
                            record.priority === "P0" ? "" : "muted"
                          }`}
                          aria-label={`${record.company} 优先级`}
                          value={record.priority}
                          style={{
                            color:
                              record.priority === "P0"
                                ? "var(--p0-color)"
                                : "var(--text-muted)",
                          }}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (isPriority(val) && val !== record.priority) {
                              onUpdateRecord(
                                record.id,
                                { priority: val },
                                {
                                  recordUndo: true,
                                  undoLabel: `撤销修改 ${record.company} 优先级`,
                                }
                              );
                            }
                          }}
                        >
                          {PRIORITIES.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </td>

                  <td
                    style={{
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      color: "var(--text-muted)",
                      fontSize: "12.5px",
                    }}
                    title={district}
                  >
                    {district}
                  </td>

                  <td>
                    <div className="table-status-cell">
                      <span
                        className={`table-preview ${hot ? "hot" : ""}`}
                        title={statusText}
                      >
                        {statusText}
                      </span>
                      <span className={`table-time-meta tabular-nums ${reminderClass}`}>
                        {reminderText}
                      </span>
                    </div>
                  </td>

                  <td onClick={(e) => e.stopPropagation()}>
                    <div className="table-ops">
                      {safeUrl ? (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="icon-btn ghost"
                          style={{ width: "26px", height: "26px" }}
                          title="打开 JD"
                          aria-label={`打开 ${record.company} JD`}
                        >
                          <ExternalLink size={13} />
                        </a>
                      ) : null}
                      {record.script.trim() ? (
                        <button
                          type="button"
                          className="icon-btn ghost"
                          style={{ width: "26px", height: "26px" }}
                          onClick={() => void handleCopy(record)}
                          title="复制沟通话术"
                          aria-label={`复制 ${record.company} 话术`}
                        >
                          {copiedId === record.id ? <Check size={13} /> : <Copy size={13} />}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="icon-btn ghost"
                        style={{ width: "26px", height: "26px" }}
                        onClick={() => onOpenDetail(record.id)}
                        title="打开详情"
                        aria-label={`打开 ${record.company} 详情`}
                      >
                        <PanelRightOpen size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <BulkActionBar
        selectedCount={selectedIds.size}
        onBulkChangeStage={(stage) => onBulkChangeStage(selectedIds, stage)}
        onBulkChangePriority={(prio) => onBulkChangePriority(selectedIds, prio)}
        onBulkSetDueDate={(date) => onBulkSetDueDate(selectedIds, date)}
        onBulkDelete={() => onBulkDelete(selectedIds)}
        onClearSelection={onClearSelection}
      />
    </>
  );
}

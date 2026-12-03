import { useEffect, useState } from "react";
import type { DragEvent } from "react";
import { ArrowRight, Check, Copy } from "lucide-react";
import { getCompanyAvatar } from "../domain/avatar.ts";
import { classifyDistrict } from "../domain/filters.ts";
import { getRottingInfo, isUnreadHot } from "../domain/rotting.ts";
import {
  ACTIVE_STAGES,
  BACKLOG_STAGES,
  STAGE_MAP,
  STAGES,
} from "../domain/stages.ts";
import type {
  JobRecord,
  KanbanScope,
  StageId,
  StageMeta,
} from "../domain/types.ts";
import { copyTextToClipboard } from "./uiHelpers.ts";

interface KanbanViewProps {
  records: JobRecord[];
  kanbanScope: KanbanScope;
  onChangeScope: (scope: KanbanScope) => void;
  onChangeStage: (id: string, nextStage: StageId) => void;
  onAdvanceStage: (id: string) => void;
  onOpenDetail: (id: string) => void;
  onCopySuccess?: (company: string) => void;
}

const SCOPE_MODES: readonly { id: KanbanScope; label: string }[] = [
  { id: "active5", label: "活跃 5 列" },
  { id: "with_backlog6", label: "含待投递 6 列" },
  { id: "all9", label: "全部 9 列" },
];

function getColumnsForScope(scope: KanbanScope): readonly StageMeta[] {
  switch (scope) {
    case "active5":
      return ACTIVE_STAGES;
    case "with_backlog6":
      return [...ACTIVE_STAGES, ...BACKLOG_STAGES];
    case "all9":
      return STAGES;
  }
}

function summarizeColumnMetrics(items: readonly JobRecord[]): string {
  let salarySum = 0;
  let salaryCount = 0;
  let p0Count = 0;
  for (const item of items) {
    if (item.salaryMin > 0) {
      salarySum += item.salaryMin;
      salaryCount += 1;
    }
    if (item.priority === "P0") {
      p0Count += 1;
    }
  }
  const avg = salaryCount > 0 ? `${Math.round(salarySum / salaryCount)}K` : "—";
  return `均起薪 ${avg} · P0 ${p0Count}`;
}

export function KanbanView({
  records,
  kanbanScope,
  onChangeScope,
  onChangeStage,
  onAdvanceStage,
  onOpenDetail,
  onCopySuccess,
}: KanbanViewProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<StageId | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!copiedId) return;
    const timer = window.setTimeout(() => setCopiedId(null), 1500);
    return () => window.clearTimeout(timer);
  }, [copiedId]);

  const columns = getColumnsForScope(kanbanScope);

  const grouped = new Map<StageId, JobRecord[]>();
  for (const col of columns) {
    grouped.set(col.id, []);
  }
  for (const record of records) {
    const bucket = grouped.get(record.stage);
    if (bucket) {
      bucket.push(record);
    }
  }

  const handleDragStart = (event: DragEvent<HTMLElement>, recordId: string) => {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", recordId);
    setDraggingId(recordId);
  };

  const handleDragOver = (event: DragEvent<HTMLElement>, stageId: StageId) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (dragOverStage !== stageId) {
      setDragOverStage(stageId);
    }
  };

  const handleDrop = (event: DragEvent<HTMLElement>, targetStage: StageId) => {
    event.preventDefault();
    const transferredId = event.dataTransfer.getData("text/plain");
    const targetId = transferredId || draggingId;
    setDraggingId(null);
    setDragOverStage(null);
    if (targetId) {
      onChangeStage(targetId, targetStage);
    }
  };

  const handleDragEnd = () => {
    setDraggingId(null);
    setDragOverStage(null);
  };

  const handleCopy = async (record: JobRecord) => {
    const ok = await copyTextToClipboard(record.script);
    if (ok) {
      setCopiedId(record.id);
      onCopySuccess?.(record.company);
    }
  };

  return (
    <section className="kanban-wrap" aria-label="求职管道看板">
      <div className="kanban-topbar">
        <div className="segmented" role="group" aria-label="看板列数模式">
          {SCOPE_MODES.map((mode) => (
            <button
              key={mode.id}
              type="button"
              className={`seg-btn ${kanbanScope === mode.id ? "active" : ""}`}
              onClick={() => onChangeScope(mode.id)}
            >
              {mode.label}
            </button>
          ))}
        </div>
        <span className="kanban-hint">拖拽卡片跨列流转阶段 · 点击卡片打开侧栏</span>
      </div>

      <div className={`kanban-board scope-${kanbanScope}`}>
        {columns.map((col) => {
          const items = grouped.get(col.id) ?? [];
          const isDropTarget = dragOverStage === col.id;
          return (
            <div
              key={col.id}
              className={`kanban-col ${isDropTarget ? "drag-over" : ""}`}
              onDragOver={(e) => handleDragOver(e, col.id)}
              onDragLeave={(e) => {
                if (
                  dragOverStage === col.id &&
                  !(
                    e.relatedTarget instanceof Node &&
                    e.currentTarget.contains(e.relatedTarget)
                  )
                ) {
                  setDragOverStage(null);
                }
              }}
              onDrop={(e) => handleDrop(e, col.id)}
            >
              <div className="kanban-col-head">
                <div className="kanban-col-title-row">
                  <div className="kanban-col-title">
                    <span
                      className="stage-dot"
                      style={{ backgroundColor: col.color }}
                      aria-hidden="true"
                    />
                    <span>{col.label}</span>
                  </div>
                  <span className="topbar-count tabular-nums">{items.length}</span>
                </div>
                <span className="kanban-col-metrics tabular-nums">
                  {summarizeColumnMetrics(items)}
                </span>
              </div>

              <div className="kanban-col-cards">
                {items.length === 0 ? (
                  <div className="kanban-empty">拖拽机会到此列</div>
                ) : (
                  items.map((record) => {
                    const hot = isUnreadHot(record);
                    const rotting = getRottingInfo(record);
                    const avatar = getCompanyAvatar(record.company);
                    const stageMeta = STAGE_MAP[record.stage];
                    const district = classifyDistrict(record.district, record.address);

                    return (
                      <article
                        key={record.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, record.id)}
                        onDragEnd={handleDragEnd}
                        onClick={() => onOpenDetail(record.id)}
                        className={`kanban-card ${
                          hot
                            ? "is-hot"
                            : rotting.level !== "none"
                              ? "is-rotting"
                              : ""
                        } ${draggingId === record.id ? "dragging" : ""}`}
                      >
                        <div className="kanban-card-top">
                          <div className="kanban-card-company">
                            <span
                              className="company-avatar sm"
                              style={{ backgroundColor: avatar.bg, color: avatar.fg }}
                              aria-hidden="true"
                            >
                              {avatar.initials}
                            </span>
                            {hot ? <span className="pulse-dot" /> : null}
                            <span>{record.company}</span>
                          </div>
                          <span
                            className="tabular-nums"
                            style={{
                              fontSize: "11.5px",
                              fontWeight: 600,
                              color:
                                record.salaryMin >= 30
                                  ? "var(--accent-hover)"
                                  : "var(--text-secondary)",
                              flexShrink: 0,
                            }}
                          >
                            {record.salary}
                          </span>
                        </div>

                        <div className="kanban-card-mid">
                          <span className="kanban-card-role" title={record.role}>
                            {record.role}
                          </span>
                          <span style={{ flexShrink: 0, color: "var(--text-muted)" }}>
                            {district} ·{" "}
                            <strong
                              style={{
                                color:
                                  record.priority === "P0"
                                    ? "var(--p0-color)"
                                    : "var(--text-muted)",
                              }}
                            >
                              {record.priority}
                            </strong>
                          </span>
                        </div>

                        <div className="kanban-card-bot">
                          {rotting.level !== "none" ? (
                            <span className={`rotting-tag ${rotting.level} tabular-nums`}>
                              {rotting.label}
                            </span>
                          ) : (
                            <span
                              className="tabular-nums"
                              style={{ fontSize: "11px", color: "var(--text-muted)" }}
                            >
                              {record.lastTime}
                            </span>
                          )}

                          <div
                            className="kanban-card-hover-ops"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {record.script.trim() ? (
                              <button
                                type="button"
                                className="icon-btn"
                                style={{ width: "22px", height: "22px" }}
                                onClick={() => void handleCopy(record)}
                                title="复制话术"
                                aria-label={`复制 ${record.company} 话术`}
                              >
                                {copiedId === record.id ? (
                                  <Check size={11} />
                                ) : (
                                  <Copy size={11} />
                                )}
                              </button>
                            ) : null}
                            {stageMeta.nextStage && stageMeta.nextLabel ? (
                              <button
                                type="button"
                                className="icon-btn"
                                style={{ width: "22px", height: "22px" }}
                                onClick={() => onAdvanceStage(record.id)}
                                title={`推进：${stageMeta.nextLabel}`}
                                aria-label={`推进 ${record.company}`}
                              >
                                <ArrowRight size={11} />
                              </button>
                            ) : null}
                          </div>
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

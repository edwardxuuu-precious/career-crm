import { useEffect, useState } from "react";
import type { DragEvent } from "react";
import { ArrowRight, Check, Copy } from "lucide-react";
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

function summarizeAvgSalary(items: readonly JobRecord[]): string {
  let salarySum = 0;
  let salaryCount = 0;
  for (const item of items) {
    if (item.salaryMin > 0) {
      salarySum += item.salaryMin;
      salaryCount += 1;
    }
  }
  return salaryCount > 0 ? `均 ${Math.round(salarySum / salaryCount)}K` : "—";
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
        <span className="kanban-hint">拖拽卡片流转阶段</span>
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
                <div className="kanban-col-title">
                  <span
                    className="stage-dot"
                    style={{ backgroundColor: col.color }}
                    aria-hidden="true"
                  />
                  <span>{col.label}</span>
                  <span className="kanban-col-count tabular-nums">{items.length}</span>
                </div>
                <span className="kanban-col-metrics tabular-nums">
                  {summarizeAvgSalary(items)}
                </span>
              </div>

              <div className="kanban-col-cards">
                {items.length === 0 ? (
                  <div className="kanban-empty">拖拽机会到此列</div>
                ) : (
                  items.map((record) => {
                    const hot = isUnreadHot(record);
                    const rotting = getRottingInfo(record);
                    const stageMeta = STAGE_MAP[record.stage];
                    const district = classifyDistrict(record.district, record.address);
                    const metaText =
                      district && district !== "其他" && district !== "未填写"
                        ? `${record.salary} · ${district}`
                        : record.salary;

                    return (
                      <article
                        key={record.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, record.id)}
                        onDragEnd={handleDragEnd}
                        onClick={() => onOpenDetail(record.id)}
                        className={`kanban-card ${draggingId === record.id ? "dragging" : ""}`}
                      >
                        <div className="kanban-card-top">
                          <div className="kanban-card-company">
                            {hot ? (
                              <span className="signal-dot hot" aria-label="未读" />
                            ) : rotting.level !== "none" ? (
                              <span className="signal-dot rotting" aria-label="待跟进" />
                            ) : null}
                            <span>{record.company}</span>
                          </div>
                          {record.priority === "P0" ? (
                            <span className="kanban-card-prio">P0</span>
                          ) : null}
                        </div>

                        <div className="kanban-card-role" title={record.role}>
                          {record.role}
                        </div>

                        <div className="kanban-card-bot">
                          <span className="kanban-card-meta tabular-nums" title={metaText}>
                            {metaText}
                          </span>

                          <div
                            className="kanban-card-hover-ops"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {record.script.trim() ? (
                              <button
                                type="button"
                                className="icon-btn ghost"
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
                                className="icon-btn ghost"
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

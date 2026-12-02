import { useState } from "react";
import type { DragEvent } from "react";
import { ArrowRight } from "lucide-react";
import { classifyDistrict, isUnreadHot } from "../domain/filters.ts";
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
import { getPriorityBadgeClass, getStatusStripParts } from "./JobCard.tsx";

interface KanbanViewProps {
  records: JobRecord[];
  kanbanScope: KanbanScope;
  onChangeScope: (scope: KanbanScope) => void;
  onChangeStage: (id: string, nextStage: StageId) => void;
  onAdvanceStage: (id: string) => void;
  onOpenDetail: (id: string) => void;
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

export function KanbanView({
  records,
  kanbanScope,
  onChangeScope,
  onChangeStage,
  onAdvanceStage,
  onOpenDetail,
}: KanbanViewProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<StageId | null>(null);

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

  return (
    <section className="kanban-wrap" aria-label="求职漏斗看板">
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
        <span className="kanban-hint">拖拽卡片跨列流转阶段，支持操作撤销</span>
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
              onDragLeave={() => {
                if (dragOverStage === col.id) setDragOverStage(null);
              }}
              onDrop={(e) => handleDrop(e, col.id)}
            >
              <div className="kanban-col-head">
                <div className="kanban-col-title">
                  <span
                    className="stage-pill-dot"
                    style={{ backgroundColor: col.color }}
                    aria-hidden="true"
                  />
                  <span>{col.label}</span>
                </div>
                <span className="count-pill tabular-nums">{items.length}</span>
              </div>

              <div className="kanban-col-cards">
                {items.length === 0 ? (
                  <div className="kanban-empty">拖拽卡片到此列</div>
                ) : (
                  items.map((record) => {
                    const hot = isUnreadHot(record);
                    const stageMeta = STAGE_MAP[record.stage];
                    const district = classifyDistrict(record.district, record.address);
                    const statusParts = getStatusStripParts(record.lastStatus, hot);

                    return (
                      <article
                        key={record.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, record.id)}
                        onDragEnd={handleDragEnd}
                        className={`kanban-card ${hot ? "is-hot" : ""} ${
                          draggingId === record.id ? "dragging" : ""
                        }`}
                      >
                        <div className="card-head">
                          <div className="card-identity">
                            <div className="card-company-row">
                              {hot ? <span className="pulse-dot" /> : null}
                              <strong style={{ fontSize: "13.5px" }}>
                                {record.company}
                              </strong>
                            </div>
                            <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
                              {record.role}
                            </span>
                          </div>
                          <span className={`badge ${getPriorityBadgeClass(record.priority)}`}>
                            {record.priority}
                          </span>
                        </div>

                        <div className="card-badges">
                          <span
                            className={`badge badge-salary tabular-nums ${
                              record.salaryMin >= 30 ? "high" : ""
                            }`}
                          >
                            {record.salary}
                          </span>
                          {district ? (
                            <span className="badge badge-neutral">{district}</span>
                          ) : null}
                        </div>

                        <div
                          style={{
                            fontSize: "12px",
                            color: hot ? "var(--hot)" : "var(--text-secondary)",
                            display: "-webkit-box",
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: "vertical",
                            overflow: "hidden",
                          }}
                        >
                          {statusParts.prefix ? (
                            <strong>{statusParts.prefix}</strong>
                          ) : null}
                          {statusParts.text}
                        </div>

                        <div className="kanban-card-actions">
                          <span
                            className="tabular-nums"
                            style={{ fontSize: "11px", color: "var(--text-muted)" }}
                          >
                            {record.lastTime}
                          </span>
                          <div style={{ display: "flex", gap: "6px" }}>
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => onOpenDetail(record.id)}
                            >
                              详情
                            </button>
                            {stageMeta.nextStage && stageMeta.nextLabel ? (
                              <button
                                type="button"
                                className="btn btn-sm btn-primary"
                                onClick={() => onAdvanceStage(record.id)}
                                title={stageMeta.nextLabel}
                              >
                                <ArrowRight size={12} />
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

import {
  ACTIVE_STAGES,
  ARCHIVE_STAGES,
  BACKLOG_STAGES,
} from "../domain/stages.ts";
import type {
  FilterState,
  InsightsSummary,
  StageId,
  StageMeta,
} from "../domain/types.ts";

interface FunnelStripProps {
  insights: InsightsSummary;
  filter: FilterState;
  onSelectStage: (target: StageId | "active_all") => void;
}

export function FunnelStrip({
  insights,
  filter,
  onSelectStage,
}: FunnelStripProps) {
  const countMap = new Map<StageId, number>();
  for (const bucket of insights.funnelCounts) {
    countMap.set(bucket.id, bucket.count);
  }

  const activeTotal = Math.max(1, insights.activeCount);
  const activeBarSegments = ACTIVE_STAGES.map((stage) => {
    const count = countMap.get(stage.id) ?? 0;
    return {
      stage,
      count,
      pct: count > 0 ? Math.max(4, (count / activeTotal) * 100) : 0,
    };
  }).filter((seg) => seg.count > 0);

  const renderStagePill = (stage: StageMeta) => {
    const count = countMap.get(stage.id) ?? 0;
    const isActive = filter.stage === stage.id;
    return (
      <button
        key={stage.id}
        type="button"
        className={`stage-pill ${isActive ? "active" : ""}`}
        onClick={() => onSelectStage(stage.id)}
        title={stage.description}
      >
        <span
          className="stage-pill-dot"
          style={{ backgroundColor: isActive ? "#ffffff" : stage.color }}
          aria-hidden="true"
        />
        <span>{stage.label}</span>
        <span className="stage-pill-count tabular-nums">{count}</span>
      </button>
    );
  };

  const allActiveSelected = filter.stage === "all" && filter.onlyActive;

  return (
    <section className="panel funnel-strip" aria-label="求职漏斗阶段总览">
      <div className="funnel-bar" role="group" aria-label="活跃漏斗占比条">
        {activeBarSegments.length > 0 ? (
          activeBarSegments.map(({ stage, count, pct }) => (
            <button
              key={stage.id}
              type="button"
              className="funnel-bar-seg"
              style={{
                width: `${pct}%`,
                backgroundColor: stage.color,
              }}
              onClick={() => onSelectStage(stage.id)}
              title={`${stage.label}: ${count} 家`}
              aria-label={`${stage.label} ${count} 家`}
            />
          ))
        ) : (
          <div style={{ width: "100%", height: "100%", background: "var(--bg-subtle)" }} />
        )}
      </div>

      <div className="funnel-groups">
        <div className="funnel-group">
          <button
            type="button"
            className={`stage-pill ${allActiveSelected ? "active" : ""}`}
            onClick={() => onSelectStage("active_all")}
          >
            <span
              className="stage-pill-dot"
              style={{ backgroundColor: allActiveSelected ? "#ffffff" : "var(--accent)" }}
              aria-hidden="true"
            />
            <span>全部活跃</span>
            <span className="stage-pill-count tabular-nums">{insights.activeCount}</span>
          </button>
          {ACTIVE_STAGES.map(renderStagePill)}
        </div>

        <div className="funnel-divider" aria-hidden="true" />

        <div className="funnel-group">{BACKLOG_STAGES.map(renderStagePill)}</div>

        <div className="funnel-divider" aria-hidden="true" />

        <div className="funnel-group">{ARCHIVE_STAGES.map(renderStagePill)}</div>
      </div>
    </section>
  );
}

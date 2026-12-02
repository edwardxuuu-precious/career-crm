import { STAGES } from "../domain/stages.ts";
import type {
  FilterState,
  InsightsSummary,
  Priority,
  SalaryTierId,
  StageId,
} from "../domain/types.ts";

interface InsightsViewProps {
  insights: InsightsSummary;
  onApplyDrilldown: (patch: Partial<FilterState>) => void;
}

export function InsightsView({ insights, onApplyDrilldown }: InsightsViewProps) {
  const maxFunnel = Math.max(1, ...insights.funnelCounts.map((b) => b.count));
  const maxSalary = Math.max(1, ...insights.salaryTierCounts.map((b) => b.count));
  const maxDistrict = Math.max(1, ...insights.districtCounts.map((b) => b.count));
  const maxBatch = Math.max(1, ...insights.batchCounts.map((b) => b.count));

  const drillToStage = (stage: StageId) => {
    onApplyDrilldown({
      stage,
      onlyActive: false,
      backlogOnly: false,
    });
  };

  const drillToSalary = (tier: SalaryTierId) => {
    onApplyDrilldown({ salary: tier });
  };

  const drillToDistrict = (district: string) => {
    onApplyDrilldown({ district });
  };

  const drillToBatch = (batch: string) => {
    onApplyDrilldown({ batch });
  };

  const drillToMatrixCell = (priority: Priority, stage: StageId) => {
    onApplyDrilldown({
      priority,
      stage,
      onlyActive: false,
      backlogOnly: false,
    });
  };

  return (
    <div className="insights-view">
      <div className="kpi-grid">
        <div className="panel kpi-card">
          <span className="kpi-label">活跃跟进中</span>
          <span className="kpi-value tabular-nums">{insights.activeCount}</span>
          <span className="kpi-sub tabular-nums">
            P0 活跃重点：{insights.p0ActiveCount} 家
          </span>
        </div>

        <div className="panel kpi-card">
          <span className="kpi-label">未读急回 · 待推进</span>
          <span className="kpi-value tabular-nums" style={{ color: "var(--hot)" }}>
            {insights.unreadHotCount}
          </span>
          <span className="kpi-sub tabular-nums">
            面试中 {insights.interviewingCount} 家 · 待我行动 {insights.actionNowCount} 家
          </span>
        </div>

        <div className="panel kpi-card">
          <span className="kpi-label">活跃平均起薪</span>
          <span className="kpi-value tabular-nums" style={{ color: "var(--accent-hover)" }}>
            {insights.avgActiveSalaryMin > 0 ? `${insights.avgActiveSalaryMin}K` : "—"}
          </span>
          <span className="kpi-sub tabular-nums">
            已收录 JD 档案：{insights.withJdCount} / {insights.totalCount} 家
          </span>
        </div>

        <div className="panel kpi-card">
          <span className="kpi-label">待投递 / 归档池</span>
          <span className="kpi-value tabular-nums">{insights.backlogCount}</span>
          <span className="kpi-sub tabular-nums">
            归档与过滤池：{insights.archiveCount} 家
          </span>
        </div>
      </div>

      <div className="insights-grid">
        <section className="panel insight-panel">
          <h3 className="insight-title">漏斗阶段分布（点击跳转筛选）</h3>
          <div className="bar-list">
            {insights.funnelCounts.map((bucket) => (
              <button
                key={bucket.id}
                type="button"
                className="bar-row-btn"
                onClick={() => drillToStage(bucket.id)}
              >
                <span className="bar-row-label">{bucket.label}</span>
                <div className="bar-track">
                  <div
                    className="bar-fill"
                    style={{
                      width: `${(bucket.count / maxFunnel) * 100}%`,
                      backgroundColor: bucket.color ?? "var(--accent)",
                    }}
                  />
                </div>
                <span className="bar-count tabular-nums">{bucket.count}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="panel insight-panel">
          <h3 className="insight-title">起薪区间分布（点击跳转筛选）</h3>
          <div className="bar-list">
            {insights.salaryTierCounts.map((bucket) => (
              <button
                key={bucket.id}
                type="button"
                className="bar-row-btn"
                onClick={() => drillToSalary(bucket.id)}
              >
                <span className="bar-row-label">{bucket.label}</span>
                <div className="bar-track">
                  <div
                    className="bar-fill"
                    style={{
                      width: `${(bucket.count / maxSalary) * 100}%`,
                      backgroundColor: bucket.color ?? "var(--accent)",
                    }}
                  />
                </div>
                <span className="bar-count tabular-nums">{bucket.count}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="panel insight-panel">
          <h3 className="insight-title">区域分布</h3>
          <div className="bar-list">
            {insights.districtCounts.length > 0 ? (
              insights.districtCounts.map((bucket) => (
                <button
                  key={bucket.id}
                  type="button"
                  className="bar-row-btn"
                  onClick={() => drillToDistrict(bucket.id)}
                >
                  <span className="bar-row-label">{bucket.label}</span>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{
                        width: `${(bucket.count / maxDistrict) * 100}%`,
                        backgroundColor: "#475569",
                      }}
                    />
                  </div>
                  <span className="bar-count tabular-nums">{bucket.count}</span>
                </button>
              ))
            ) : (
              <span style={{ fontSize: "12.5px", color: "var(--text-muted)" }}>
                暂无区域分布数据
              </span>
            )}
          </div>
        </section>

        <section className="panel insight-panel">
          <h3 className="insight-title">批次与来源分布</h3>
          <div className="bar-list">
            {insights.batchCounts.map((bucket) => (
              <button
                key={bucket.id}
                type="button"
                className="bar-row-btn"
                onClick={() => drillToBatch(bucket.id)}
              >
                <span className="bar-row-label">{bucket.label}</span>
                <div className="bar-track">
                  <div
                    className="bar-fill"
                    style={{
                      width: `${(bucket.count / maxBatch) * 100}%`,
                      backgroundColor: "var(--accent)",
                    }}
                  />
                </div>
                <span className="bar-count tabular-nums">{bucket.count}</span>
              </button>
            ))}
          </div>

          {insights.sourceCounts.length > 0 ? (
            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", paddingTop: "6px" }}>
              {insights.sourceCounts.map((src) => (
                <span key={src.id} className="badge badge-neutral tabular-nums">
                  {src.label} · {src.count}
                </span>
              ))}
            </div>
          ) : null}
        </section>
      </div>

      <section className="panel insight-panel">
        <h3 className="insight-title">优先级 × 阶段矩阵（点击任意非零格直达列表）</h3>
        <div className="matrix-wrap">
          <table className="matrix-table">
            <thead>
              <tr>
                <th>优先级</th>
                {STAGES.map((stage) => (
                  <th key={stage.id} style={{ color: stage.color }}>
                    {stage.label}
                  </th>
                ))}
                <th>小计</th>
              </tr>
            </thead>
            <tbody>
              {insights.matrix.map((row) => (
                <tr key={row.priority}>
                  <td>{row.priority}</td>
                  {STAGES.map((stage) => {
                    const count = row.byStage[stage.id] ?? 0;
                    return (
                      <td key={stage.id}>
                        {count > 0 ? (
                          <button
                            type="button"
                            className="matrix-cell-btn tabular-nums"
                            style={{
                              backgroundColor: stage.bg,
                              borderColor: stage.border,
                              color: stage.color,
                            }}
                            onClick={() => drillToMatrixCell(row.priority, stage.id)}
                          >
                            {count}
                          </button>
                        ) : (
                          <span style={{ color: "var(--text-muted)" }}>·</span>
                        )}
                      </td>
                    );
                  })}
                  <td className="tabular-nums" style={{ fontWeight: 700 }}>
                    {row.total}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

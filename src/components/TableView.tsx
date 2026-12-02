import { useEffect, useState } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";
import { classifyDistrict, isUnreadHot } from "../domain/filters.ts";
import { isStageId, STAGE_MAP, STAGES } from "../domain/stages.ts";
import type {
  FilterState,
  JobRecord,
  SortField,
  StageId,
} from "../domain/types.ts";
import {
  copyTextToClipboard,
  getPriorityBadgeClass,
  getSafeExternalUrl,
  getStatusStripParts,
} from "./JobCard.tsx";

interface TableViewProps {
  records: JobRecord[];
  filter: FilterState;
  onUpdateFilter: (patch: Partial<FilterState>) => void;
  onChangeStage: (id: string, nextStage: StageId) => void;
  onOpenDetail: (id: string) => void;
}

export function TableView({
  records,
  filter,
  onUpdateFilter,
  onChangeStage,
  onOpenDetail,
}: TableViewProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!copiedId) return;
    const timer = window.setTimeout(() => setCopiedId(null), 1600);
    return () => window.clearTimeout(timer);
  }, [copiedId]);

  const handleSortClick = (field: SortField) => {
    if (filter.sortBy === field) {
      onUpdateFilter({ sortDir: filter.sortDir === "asc" ? "desc" : "asc" });
    } else {
      onUpdateFilter({
        sortBy: field,
        sortDir: field === "salary" || field === "time" ? "desc" : "asc",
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
    }
  };

  if (records.length === 0) {
    return (
      <section className="panel empty-state">
        <h3>当前筛选条件下暂无数据</h3>
        <p>请调整上方筛选条件或切换阶段查看明细列表。</p>
      </section>
    );
  }

  return (
    <section className="panel table-wrap" aria-label="岗位明细表格">
      <table className="data-table">
        <thead>
          <tr>
            <th>
              <button
                type="button"
                className={`th-sort-btn ${filter.sortBy === "priority" ? "active" : ""}`}
                onClick={() => handleSortClick("priority")}
              >
                <span>优先级</span>
                {renderSortArrow("priority")}
              </button>
            </th>
            <th>
              <button
                type="button"
                className={`th-sort-btn ${filter.sortBy === "company" ? "active" : ""}`}
                onClick={() => handleSortClick("company")}
              >
                <span>公司 / 岗位</span>
                {renderSortArrow("company")}
              </button>
            </th>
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
            <th>当前阶段</th>
            <th>JD / 切入方向</th>
            <th>
              <button
                type="button"
                className={`th-sort-btn ${filter.sortBy === "time" ? "active" : ""}`}
                onClick={() => handleSortClick("time")}
              >
                <span>最新动态</span>
                {renderSortArrow("time")}
              </button>
            </th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          {records.map((record) => {
            const hot = isUnreadHot(record);
            const stageMeta = STAGE_MAP[record.stage];
            const district = classifyDistrict(record.district, record.address);
            const safeUrl = getSafeExternalUrl(record.url);
            const statusParts = getStatusStripParts(record.lastStatus, hot);
            const preview =
              record.pitchAngle?.trim() ||
              record.jdSummary?.trim() ||
              record.strategy.trim() ||
              "—";

            return (
              <tr key={record.id}>
                <td>
                  <span className={`badge ${getPriorityBadgeClass(record.priority)}`}>
                    {record.priority}
                  </span>
                </td>
                <td>
                  <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                    <div className="card-company-row">
                      {hot ? <span className="pulse-dot" /> : null}
                      <strong>{record.company}</strong>
                      {district ? (
                        <span className="badge-micro">{district}</span>
                      ) : null}
                    </div>
                    <span style={{ fontSize: "12.5px", color: "var(--text-secondary)" }}>
                      {record.role}
                    </span>
                    {record.sourceType || record.batchTag ? (
                      <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                        {record.sourceType ? (
                          <span className="badge-micro">{record.sourceType}</span>
                        ) : null}
                        {record.batchTag ? (
                          <span className="badge-micro">{record.batchTag}</span>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </td>
                <td className="tabular-nums" style={{ whiteSpace: "nowrap", fontWeight: 600 }}>
                  {record.salary}
                </td>
                <td>
                  <select
                    className="table-stage-select"
                    aria-label={`${record.company} 阶段`}
                    value={record.stage}
                    style={{
                      color: stageMeta.color,
                      backgroundColor: stageMeta.bg,
                      borderColor: stageMeta.border,
                    }}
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
                </td>
                <td>
                  <div className="table-preview" title={preview}>
                    {preview}
                  </div>
                </td>
                <td>
                  <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                    <span
                      className="tabular-nums"
                      style={{ fontSize: "11.5px", color: "var(--text-muted)" }}
                    >
                      {record.lastTime}
                    </span>
                    <span
                      style={{
                        fontSize: "12.5px",
                        color: hot ? "var(--hot)" : "var(--text-primary)",
                        maxWidth: "240px",
                      }}
                    >
                      {statusParts.prefix ? <strong>{statusParts.prefix}</strong> : null}
                      {statusParts.text}
                    </span>
                  </div>
                </td>
                <td>
                  <div className="table-ops">
                    {safeUrl ? (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-sm"
                        title="打开原岗位 JD"
                      >
                        <span>JD</span>
                        <ExternalLink size={12} />
                      </a>
                    ) : null}
                    {record.script.trim() ? (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => void handleCopy(record)}
                        title="复制沟通话术"
                      >
                        {copiedId === record.id ? <Check size={12} /> : <Copy size={12} />}
                        <span>{copiedId === record.id ? "✓" : "话术"}</span>
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => onOpenDetail(record.id)}
                    >
                      详情
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

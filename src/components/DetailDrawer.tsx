import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import { parseTimeKey } from "../domain/filters.ts";
import { findPrivacyWarnings } from "../domain/privacy.ts";
import {
  ACTIVE_STAGES,
  ARCHIVE_STAGES,
  BACKLOG_STAGES,
  isPriority,
  isStageId,
  PRIORITIES,
  STAGE_MAP,
} from "../domain/stages.ts";
import type {
  DueDiligenceChecks,
  JobRecord,
  StageId,
} from "../domain/types.ts";
import type { UpdateJobOptions } from "../state/useCareerStore.ts";
import {
  copyTextToClipboard,
  getPriorityBadgeClass,
  getSafeExternalUrl,
} from "./JobCard.tsx";

interface DetailDrawerProps {
  record: JobRecord | null;
  privacyKeywords: readonly string[];
  activeIndex: number;
  totalFiltered: number;
  onClose: () => void;
  onNavigate: (direction: "prev" | "next") => void;
  onChangeStage: (id: string, nextStage: StageId) => void;
  onUpdateRecord: (
    id: string,
    patch: Partial<JobRecord>,
    options?: UpdateJobOptions
  ) => void;
  onDeleteRecord: (id: string) => void;
  onAddHistoryLog: (id: string, eventText: string) => void;
  onDeleteHistoryLog: (id: string, index: number) => void;
  onToggleCheck: (id: string, key: keyof DueDiligenceChecks) => void;
  onCopySuccess?: (company: string) => void;
}

interface EditDraft {
  company: string;
  role: string;
  salary: string;
  salaryMin: string;
  district: string;
  address: string;
  fundingScale: string;
  recruiter: string;
  resumeVer: string;
  url: string;
  sourceType: string;
  batchTag: string;
  tags: string;
  scriptLabel: string;
  jdSummary: string;
  pitchAngle: string;
  strategy: string;
  interviewDetails: string;
}

const LOG_PRESETS: readonly string[] = [
  "已发定制简历",
  "已读未回 · 48h 二触",
  "HR 已约一面",
  "完成一面待反馈",
  "约到二面 / 终面",
  "发感谢信与复盘",
];

const CHECK_ITEMS: readonly { key: keyof DueDiligenceChecks; label: string }[] = [
  { key: "money", label: "薪资预算与商业盈利核实" },
  { key: "product", label: "核心产品与真实需求判断" },
  { key: "ammo", label: "项目案例与面试弹药齐备" },
  { key: "authority", label: "对接人角色与拍板链路明确" },
];

function createDraftFromRecord(record: JobRecord): EditDraft {
  return {
    company: record.company,
    role: record.role,
    salary: record.salary,
    salaryMin: String(record.salaryMin),
    district: record.district,
    address: record.address,
    fundingScale: record.fundingScale,
    recruiter: record.recruiter,
    resumeVer: record.resumeVer,
    url: record.url,
    sourceType: record.sourceType ?? "",
    batchTag: record.batchTag ?? "",
    tags: record.tags.join("、"),
    scriptLabel: record.scriptLabel,
    jdSummary: record.jdSummary ?? "",
    pitchAngle: record.pitchAngle ?? "",
    strategy: record.strategy,
    interviewDetails: (record.interviewDetails ?? []).join("\n"),
  };
}

export function DetailDrawer({
  record,
  privacyKeywords,
  activeIndex,
  totalFiltered,
  onClose,
  onNavigate,
  onChangeStage,
  onUpdateRecord,
  onDeleteRecord,
  onAddHistoryLog,
  onDeleteHistoryLog,
  onToggleCheck,
  onCopySuccess,
}: DetailDrawerProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editDraft, setEditDraft] = useState<EditDraft | null>(null);
  const [logInput, setLogInput] = useState("");
  const [copied, setCopied] = useState(false);

  const logInputRef = useRef<HTMLInputElement | null>(null);
  const undoSessionRef = useRef<string | null>(null);

  useEffect(() => {
    setIsEditing(false);
    setEditDraft(null);
    setLogInput("");
    setCopied(false);
    undoSessionRef.current = null;
  }, [record?.id]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(timer);
  }, [copied]);

  if (!record) return null;

  const safeUrl = getSafeExternalUrl(record.url);
  const privacyMatches = findPrivacyWarnings(record.script, privacyKeywords);
  const mainPills = [...ACTIVE_STAGES, ...BACKLOG_STAGES];
  const isArchiveStage = ARCHIVE_STAGES.some((s) => s.id === record.stage);

  const startEdit = () => {
    setEditDraft(createDraftFromRecord(record));
    setIsEditing(true);
  };

  const handleEditSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!editDraft) return;
    if (!editDraft.company.trim() || !editDraft.role.trim()) return;

    const parsedSalaryMin = Number(editDraft.salaryMin);
    const tagsList = editDraft.tags
      .split(/[,，、\s]+/)
      .map((item) => item.trim())
      .filter(Boolean);
    const detailsList = editDraft.interviewDetails
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    onUpdateRecord(
      record.id,
      {
        company: editDraft.company.trim(),
        role: editDraft.role.trim(),
        salary: editDraft.salary.trim() || "面议",
        salaryMin: Number.isFinite(parsedSalaryMin) ? Math.max(0, parsedSalaryMin) : 0,
        district: editDraft.district.trim() || "未填写",
        address: editDraft.address.trim(),
        fundingScale: editDraft.fundingScale.trim(),
        recruiter: editDraft.recruiter.trim(),
        resumeVer: editDraft.resumeVer.trim(),
        url: editDraft.url.trim(),
        sourceType: editDraft.sourceType.trim() || undefined,
        batchTag: editDraft.batchTag.trim() || undefined,
        tags: tagsList,
        scriptLabel: editDraft.scriptLabel.trim() || "沟通话术",
        jdSummary: editDraft.jdSummary.trim() || undefined,
        pitchAngle: editDraft.pitchAngle.trim() || undefined,
        strategy: editDraft.strategy.trim(),
        interviewDetails: detailsList.length > 0 ? detailsList : undefined,
      },
      {
        recordUndo: true,
        undoLabel: `撤销编辑「${record.company}」`,
        toastMessage: "已保存岗位信息",
      }
    );
    setIsEditing(false);
    setEditDraft(null);
  };

  const handleLogSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = logInput.trim();
    if (!trimmed) return;
    onAddHistoryLog(record.id, trimmed);
    setLogInput("");
  };

  const handleScriptChange = (value: string) => {
    const token = `${record.id}:script`;
    const firstInSession = undoSessionRef.current !== token;
    undoSessionRef.current = token;
    onUpdateRecord(
      record.id,
      { script: value },
      {
        recordUndo: firstInSession,
        undoLabel: `撤销修改「${record.company}」话术`,
      }
    );
  };

  const handleNotesChange = (value: string) => {
    const token = `${record.id}:notes`;
    const firstInSession = undoSessionRef.current !== token;
    undoSessionRef.current = token;
    onUpdateRecord(
      record.id,
      { notes: value || undefined },
      {
        recordUndo: firstInSession,
        undoLabel: `撤销修改「${record.company}」备注`,
      }
    );
  };

  const handleCopyScript = async () => {
    const ok = await copyTextToClipboard(record.script);
    if (ok) {
      setCopied(true);
      onCopySuccess?.(record.company);
    }
  };

  return (
    <div
      className="overlay-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`${record.company} 详情抽屉`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="drawer-panel">
        <header className="drawer-header">
          <div className="drawer-nav">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onNavigate("prev")}
              disabled={totalFiltered === 0 || activeIndex === 0}
              title="上一条 (←)"
              aria-label="上一条"
            >
              <ChevronLeft size={14} />
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onNavigate("next")}
              disabled={
                totalFiltered === 0 ||
                (activeIndex >= 0 && activeIndex >= totalFiltered - 1)
              }
              title="下一条 (→)"
              aria-label="下一条"
            >
              <ChevronRight size={14} />
            </button>
            <span className="drawer-index tabular-nums">
              {activeIndex >= 0
                ? `${activeIndex + 1} / ${totalFiltered}`
                : `共 ${totalFiltered} 条筛选结果`}
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <button
              type="button"
              className={`btn btn-sm ${isEditing ? "btn-active" : ""}`}
              onClick={() => (isEditing ? setIsEditing(false) : startEdit())}
            >
              <Pencil size={13} />
              <span>{isEditing ? "取消编辑" : "编辑信息"}</span>
            </button>
            <button
              type="button"
              className="btn btn-sm btn-danger-ghost"
              onClick={() => onDeleteRecord(record.id)}
              title="删除此岗位（支持撤销）"
              aria-label="删除记录"
            >
              <Trash2 size={13} />
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={onClose}
              aria-label="关闭详情"
            >
              <X size={14} />
            </button>
          </div>
        </header>

        <div className="drawer-body">
          {isEditing && editDraft ? (
            <form onSubmit={handleEditSubmit} className="drawer-section">
              <div className="form-grid">
                <label className="form-field">
                  <span className="form-label">公司名称 *</span>
                  <input
                    className="form-control"
                    value={editDraft.company}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, company: e.target.value })
                    }
                    required
                  />
                </label>
                <label className="form-field">
                  <span className="form-label">岗位名称 *</span>
                  <input
                    className="form-control"
                    value={editDraft.role}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, role: e.target.value })
                    }
                    required
                  />
                </label>
                <label className="form-field">
                  <span className="form-label">薪资展示</span>
                  <input
                    className="form-control"
                    value={editDraft.salary}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, salary: e.target.value })
                    }
                  />
                </label>
                <label className="form-field">
                  <span className="form-label">起薪下限 (K)</span>
                  <input
                    type="number"
                    min={0}
                    className="form-control"
                    value={editDraft.salaryMin}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, salaryMin: e.target.value })
                    }
                  />
                </label>
                <label className="form-field">
                  <span className="form-label">城市 / 区域</span>
                  <input
                    className="form-control"
                    value={editDraft.district}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, district: e.target.value })
                    }
                  />
                </label>
                <label className="form-field">
                  <span className="form-label">详细地点 / 地铁</span>
                  <input
                    className="form-control"
                    value={editDraft.address}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, address: e.target.value })
                    }
                  />
                </label>
                <label className="form-field">
                  <span className="form-label">融资 / 规模</span>
                  <input
                    className="form-control"
                    value={editDraft.fundingScale}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, fundingScale: e.target.value })
                    }
                  />
                </label>
                <label className="form-field">
                  <span className="form-label">对接人 / 角色</span>
                  <input
                    className="form-control"
                    value={editDraft.recruiter}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, recruiter: e.target.value })
                    }
                  />
                </label>
                <label className="form-field">
                  <span className="form-label">投递简历版本</span>
                  <input
                    className="form-control"
                    value={editDraft.resumeVer}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, resumeVer: e.target.value })
                    }
                  />
                </label>
                <label className="form-field">
                  <span className="form-label">渠道来源 (sourceType)</span>
                  <input
                    className="form-control"
                    value={editDraft.sourceType}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, sourceType: e.target.value })
                    }
                  />
                </label>
                <label className="form-field">
                  <span className="form-label">批次标签 (batchTag)</span>
                  <input
                    className="form-control"
                    value={editDraft.batchTag}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, batchTag: e.target.value })
                    }
                  />
                </label>
                <label className="form-field">
                  <span className="form-label">话术标签</span>
                  <input
                    className="form-control"
                    value={editDraft.scriptLabel}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, scriptLabel: e.target.value })
                    }
                  />
                </label>
                <label className="form-field full">
                  <span className="form-label">原岗位 JD 链接</span>
                  <input
                    className="form-control"
                    value={editDraft.url}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, url: e.target.value })
                    }
                  />
                </label>
                <label className="form-field full">
                  <span className="form-label">标签（逗号或顿号分隔）</span>
                  <input
                    className="form-control"
                    value={editDraft.tags}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, tags: e.target.value })
                    }
                  />
                </label>
                <label className="form-field full">
                  <span className="form-label">JD 简介</span>
                  <textarea
                    className="form-textarea"
                    rows={3}
                    value={editDraft.jdSummary}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, jdSummary: e.target.value })
                    }
                  />
                </label>
                <label className="form-field full">
                  <span className="form-label">重点切入方向</span>
                  <textarea
                    className="form-textarea"
                    rows={2}
                    value={editDraft.pitchAngle}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, pitchAngle: e.target.value })
                    }
                  />
                </label>
                <label className="form-field full">
                  <span className="form-label">下一步推进策略</span>
                  <textarea
                    className="form-textarea"
                    rows={2}
                    value={editDraft.strategy}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, strategy: e.target.value })
                    }
                  />
                </label>
                <label className="form-field full">
                  <span className="form-label">面试详细聊的细节（每行一条）</span>
                  <textarea
                    className="form-textarea"
                    rows={4}
                    value={editDraft.interviewDetails}
                    onChange={(e) =>
                      setEditDraft({
                        ...editDraft,
                        interviewDetails: e.target.value,
                      })
                    }
                    placeholder="每行输入一条准备深挖的问题、指标或案例要点"
                  />
                </label>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setIsEditing(false)}
                >
                  取消
                </button>
                <button type="submit" className="btn btn-primary">
                  保存修改
                </button>
              </div>
            </form>
          ) : (
            <>
              <div>
                <div className="card-company-row" style={{ marginBottom: "4px" }}>
                  <h2 style={{ margin: 0, fontSize: "20px", fontWeight: 700 }}>
                    {record.company}
                  </h2>
                  <span
                    className="badge"
                    style={{
                      color: STAGE_MAP[record.stage].color,
                      backgroundColor: STAGE_MAP[record.stage].bg,
                      borderColor: STAGE_MAP[record.stage].border,
                    }}
                  >
                    {STAGE_MAP[record.stage].label}
                  </span>
                  <span className={`badge ${getPriorityBadgeClass(record.priority)}`}>
                    {record.priority}
                  </span>
                  <span
                    className={`badge badge-salary tabular-nums ${
                      record.salaryMin >= 30 ? "high" : ""
                    }`}
                  >
                    {record.salary}
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: "14px", color: "var(--text-secondary)" }}>
                  {record.role}
                </p>
              </div>

              <section className="drawer-section">
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "10px",
                    flexWrap: "wrap",
                  }}
                >
                  <span className="drawer-section-title">漏斗阶段与优先级</span>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    {PRIORITIES.map((p) => (
                      <button
                        key={p}
                        type="button"
                        className={`btn btn-sm ${
                          record.priority === p ? "btn-active" : ""
                        }`}
                        onClick={() => {
                          if (isPriority(p) && record.priority !== p) {
                            onUpdateRecord(
                              record.id,
                              { priority: p },
                              {
                                recordUndo: true,
                                undoLabel: `撤销优先级修改`,
                                toastMessage: `已设为 ${p}`,
                              }
                            );
                          }
                        }}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="stage-picker-pills">
                  {mainPills.map((stage) => {
                    const active = record.stage === stage.id;
                    return (
                      <button
                        key={stage.id}
                        type="button"
                        className={`stage-pill ${active ? "active" : ""}`}
                        onClick={() => onChangeStage(record.id, stage.id)}
                      >
                        <span
                          className="stage-pill-dot"
                          style={{
                            backgroundColor: active ? "#ffffff" : stage.color,
                          }}
                        />
                        <span>{stage.label}</span>
                      </button>
                    );
                  })}

                  <select
                    className="filter-select"
                    aria-label="归档阶段"
                    value={isArchiveStage ? record.stage : ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (isStageId(val)) {
                        onChangeStage(record.id, val);
                      }
                    }}
                  >
                    <option value="">归档 / 留底…</option>
                    {ARCHIVE_STAGES.map((stage) => (
                      <option key={stage.id} value={stage.id}>
                        {stage.label}
                      </option>
                    ))}
                  </select>
                </div>
              </section>

              <section className="meta-grid">
                <div className="meta-item">
                  <span className="meta-label">城市 / 地点</span>
                  <span className="meta-val">
                    {record.district}
                    {record.address ? ` · ${record.address}` : ""}
                  </span>
                </div>
                <div className="meta-item">
                  <span className="meta-label">融资 / 规模</span>
                  <span className="meta-val">{record.fundingScale || "—"}</span>
                </div>
                <div className="meta-item">
                  <span className="meta-label">对接人</span>
                  <span className="meta-val">{record.recruiter || "—"}</span>
                </div>
                <div className="meta-item">
                  <span className="meta-label">简历版本</span>
                  <span className="meta-val">{record.resumeVer || "—"}</span>
                </div>
                <div className="meta-item">
                  <span className="meta-label">来源 / 批次</span>
                  <span className="meta-val">
                    {[record.sourceType, record.batchTag].filter(Boolean).join(" · ") || "—"}
                  </span>
                </div>
                <div className="meta-item">
                  <span className="meta-label">岗位链接</span>
                  {safeUrl ? (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="meta-val"
                      style={{
                        color: "var(--accent-hover)",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                      }}
                    >
                      <span>打开 JD</span>
                      <ExternalLink size={12} />
                    </a>
                  ) : (
                    <span className="meta-val">—</span>
                  )}
                </div>
              </section>

              <section className="drawer-section">
                <h3 className="drawer-section-title">JD 简介</h3>
                <div className="panel" style={{ padding: "12px 14px", fontSize: "13px" }}>
                  {record.jdSummary?.trim() ? (
                    <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{record.jdSummary}</p>
                  ) : (
                    <span style={{ color: "var(--text-muted)" }}>
                      暂未录入 JD 简介，可点击上方「编辑信息」补充。
                    </span>
                  )}
                </div>
              </section>

              <section className="drawer-section">
                <h3 className="drawer-section-title">重点切入方向与推进策略</h3>
                <div className="panel" style={{ padding: "12px 14px", display: "flex", flexDirection: "column", gap: "8px", fontSize: "13px" }}>
                  <div>
                    <strong style={{ color: "var(--accent-hover)" }}>重点切入：</strong>
                    <span>{record.pitchAngle?.trim() || "暂未设定"}</span>
                  </div>
                  <div>
                    <strong>下一步策略：</strong>
                    <span>{record.strategy.trim() || "暂未填写"}</span>
                  </div>
                </div>
              </section>

              <section className="drawer-section">
                <h3 className="drawer-section-title">
                  面试详细聊的细节 ({record.interviewDetails?.length ?? 0})
                </h3>
                <div className="panel" style={{ padding: "12px 14px", fontSize: "13px" }}>
                  {record.interviewDetails && record.interviewDetails.length > 0 ? (
                    <ul style={{ margin: 0, paddingLeft: "18px", display: "flex", flexDirection: "column", gap: "6px" }}>
                      {record.interviewDetails.map((detail, idx) => (
                        <li key={idx}>{detail}</li>
                      ))}
                    </ul>
                  ) : (
                    <span style={{ color: "var(--text-muted)" }}>
                      暂未整理面试深聊清单，点击「编辑信息」按行添加核心项目指标与追问预案。
                    </span>
                  )}
                </div>
              </section>

              <section className="drawer-section">
                <div className="script-box">
                  <div className="script-box-head">
                    <span className="script-box-label">
                      {record.scriptLabel || "沟通话术"} · 自动保存
                    </span>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span
                        className="tabular-nums"
                        style={{ fontSize: "11.5px", color: "var(--text-muted)" }}
                      >
                        {record.script.length} 字
                      </span>
                      <button
                        type="button"
                        className={`copy-btn ${copied ? "copied" : ""}`}
                        onClick={() => void handleCopyScript()}
                      >
                        {copied ? <Check size={12} /> : <Copy size={12} />}
                        <span>{copied ? "✓ 已复制" : "一键复制"}</span>
                      </button>
                    </div>
                  </div>
                  <textarea
                    className="form-textarea"
                    rows={4}
                    style={{
                      background: "var(--bg-surface)",
                      borderColor: "var(--border-warm)",
                    }}
                    value={record.script}
                    onChange={(e) => handleScriptChange(e.target.value)}
                    onBlur={() => {
                      undoSessionRef.current = null;
                    }}
                    placeholder="输入打招呼、二触或约面沟通话术…"
                  />
                </div>

                {privacyMatches.length > 0 ? (
                  <div className="privacy-banner" role="note">
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 700 }}>
                      <AlertTriangle size={14} />
                      <span>话术隐私提醒（不阻断保存，复制前请确认）</span>
                    </div>
                    {privacyMatches.map((match, idx) => (
                      <div key={idx}>
                        · {match.label}：<code>{match.excerpt}</code>
                      </div>
                    ))}
                  </div>
                ) : null}
              </section>

              <section className="drawer-section">
                <h3 className="drawer-section-title">
                  跟进时间线（最新在前 · {record.history.length} 条）
                </h3>

                <form onSubmit={handleLogSubmit} className="timeline-form">
                  <input
                    ref={logInputRef}
                    type="text"
                    className="timeline-input"
                    value={logInput}
                    onChange={(e) => setLogInput(e.target.value)}
                    placeholder="记录沟通进展，按 Enter 立即保存…"
                  />
                  <button type="submit" className="btn btn-sm btn-primary">
                    记录
                  </button>
                </form>

                <div className="preset-chips">
                  {LOG_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className="preset-chip"
                      onClick={() => {
                        setLogInput(preset);
                        logInputRef.current?.focus();
                      }}
                    >
                      + {preset}
                    </button>
                  ))}
                </div>

                <div className="timeline-list">
                  {record.history.length > 0 ? (
                    record.history
                      .map((entry, originalIndex) => ({ entry, originalIndex }))
                      .sort((a, b) => {
                        const diff = parseTimeKey(b.entry.time) - parseTimeKey(a.entry.time);
                        return diff !== 0 ? diff : a.originalIndex - b.originalIndex;
                      })
                      .map(({ entry, originalIndex }) => (
                        <div key={`${entry.time}-${originalIndex}`} className="timeline-item">
                          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                            <span className="timeline-item-time tabular-nums">
                              {entry.time}
                            </span>
                            <span className="timeline-item-event">{entry.event}</span>
                          </div>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => onDeleteHistoryLog(record.id, originalIndex)}
                            aria-label="删除该条跟进记录"
                          >
                            删除
                          </button>
                        </div>
                      ))
                  ) : (
                    <span style={{ fontSize: "12.5px", color: "var(--text-muted)" }}>
                      暂无跟进记录
                    </span>
                  )}
                </div>
              </section>

              <section className="drawer-section">
                <h3 className="drawer-section-title">尽调核对 &amp; 复盘笔记</h3>
                <div className="checks-grid">
                  {CHECK_ITEMS.map((item) => (
                    <label key={item.key} className="check-label">
                      <input
                        type="checkbox"
                        checked={Boolean(record.checks?.[item.key])}
                        onChange={() => onToggleCheck(record.id, item.key)}
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>
                <textarea
                  className="form-textarea"
                  rows={3}
                  value={record.notes ?? ""}
                  onChange={(e) => handleNotesChange(e.target.value)}
                  onBlur={() => {
                    undoSessionRef.current = null;
                  }}
                  placeholder="面试复盘、团队风格、薪资结构或待确认问题…"
                />
              </section>

              <div
                style={{
                  paddingTop: "12px",
                  borderTop: "1px solid var(--border-subtle)",
                  display: "flex",
                  justifyContent: "flex-end",
                }}
              >
                <button
                  type="button"
                  className="btn btn-sm btn-danger-ghost"
                  onClick={() => onDeleteRecord(record.id)}
                >
                  <Trash2 size={13} />
                  <span>删除此岗位（可撤销）</span>
                </button>
              </div>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}

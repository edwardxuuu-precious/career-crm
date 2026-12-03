import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  Check,
  Copy,
  ExternalLink,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { getCompanyAvatar } from "../domain/avatar.ts";
import { parseTimeKey } from "../domain/filters.ts";
import { findPrivacyWarnings } from "../domain/privacy.ts";
import { getEffectiveNextAction, getRottingInfo } from "../domain/rotting.ts";
import { isPriority, isStageId, PRIORITIES, STAGE_MAP, STAGES } from "../domain/stages.ts";
import type { DueDiligenceChecks, JobRecord, StageId } from "../domain/types.ts";
import { addDaysIsoDate, formatIsoDate } from "../domain/validation.ts";
import type { UpdateJobOptions } from "../state/useCareerStore.ts";
import { copyTextToClipboard, getSafeExternalUrl } from "./uiHelpers.ts";

interface RecordWorkspaceProps {
  record: JobRecord;
  privacyKeywords: readonly string[];
  onChangeStage: (id: string, nextStage: StageId) => void;
  onAdvanceAndNext?: (id: string) => void;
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

const LOG_PRESETS: readonly string[] = [
  "已发新版A版",
  "已发新版B版",
  "已约电话",
  "已加微信",
  "48h二触",
];

const CHECK_ITEMS: readonly { key: keyof DueDiligenceChecks; label: string }[] = [
  { key: "money", label: "钱 · 现金流" },
  { key: "product", label: "货 · 量产交付" },
  { key: "ammo", label: "弹药 · 冷启动预算" },
  { key: "authority", label: "权责 · 决策空间" },
];

export function RecordWorkspace({
  record,
  privacyKeywords,
  onChangeStage,
  onAdvanceAndNext,
  onUpdateRecord,
  onDeleteRecord,
  onAddHistoryLog,
  onDeleteHistoryLog,
  onToggleCheck,
  onCopySuccess,
}: RecordWorkspaceProps) {
  const [logInput, setLogInput] = useState("");
  const [detailInput, setDetailInput] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [copied, setCopied] = useState(false);

  const logInputRef = useRef<HTMLInputElement | null>(null);
  const undoSessionRef = useRef<string | null>(null);

  useEffect(() => {
    setLogInput("");
    setDetailInput("");
    setTagInput("");
    setCopied(false);
    undoSessionRef.current = null;
  }, [record.id]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const avatar = getCompanyAvatar(record.company);
  const stageMeta = STAGE_MAP[record.stage];
  const nextStageId = stageMeta.nextStage;
  const rotting = getRottingInfo(record);
  const safeUrl = getSafeExternalUrl(record.url);
  const privacyMatches = findPrivacyWarnings(record.script, privacyKeywords);
  const todayIso = formatIsoDate();
  const tomorrowIso = addDaysIsoDate(1);
  const plus3Iso = addDaysIsoDate(3);

  const updateWithSessionUndo = (
    fieldKey: string,
    patch: Partial<JobRecord>,
    undoLabel: string
  ) => {
    const token = `${record.id}:${fieldKey}`;
    const firstInSession = undoSessionRef.current !== token;
    undoSessionRef.current = token;
    onUpdateRecord(record.id, patch, {
      recordUndo: firstInSession,
      undoLabel,
    });
  };

  const clearSessionUndo = () => {
    undoSessionRef.current = null;
  };

  const handleCopyScript = async () => {
    const ok = await copyTextToClipboard(record.script);
    if (ok) {
      setCopied(true);
      onCopySuccess?.(record.company);
    }
  };

  const handleLogSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = logInput.trim();
    if (!trimmed) return;
    onAddHistoryLog(record.id, trimmed);
    setLogInput("");
  };

  const handleAddInterviewDetail = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = detailInput.trim();
    if (!trimmed) return;
    const next = [...(record.interviewDetails ?? []), trimmed];
    onUpdateRecord(
      record.id,
      { interviewDetails: next },
      { recordUndo: true, undoLabel: "撤销添加面试要点" }
    );
    setDetailInput("");
  };

  const handleRemoveInterviewDetail = (index: number) => {
    const next = (record.interviewDetails ?? []).filter((_, idx) => idx !== index);
    onUpdateRecord(
      record.id,
      { interviewDetails: next.length > 0 ? next : undefined },
      { recordUndo: true, undoLabel: "撤销删除面试要点" }
    );
  };

  const handleAddTag = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = tagInput.trim();
    if (!trimmed) return;
    if (record.tags.includes(trimmed)) {
      setTagInput("");
      return;
    }
    onUpdateRecord(
      record.id,
      { tags: [...record.tags, trimmed] },
      { recordUndo: true, undoLabel: "撤销添加标签" }
    );
    setTagInput("");
  };

  const handleRemoveTag = (tagToRemove: string) => {
    onUpdateRecord(
      record.id,
      { tags: record.tags.filter((t) => t !== tagToRemove) },
      { recordUndo: true, undoLabel: "撤销移除标签" }
    );
  };

  const completedChecksCount = CHECK_ITEMS.filter((item) =>
    Boolean(record.checks?.[item.key])
  ).length;

  const sortedHistory = record.history
    .map((entry, originalIndex) => ({ entry, originalIndex }))
    .sort((a, b) => {
      const diff = parseTimeKey(b.entry.time) - parseTimeKey(a.entry.time);
      return diff !== 0 ? diff : a.originalIndex - b.originalIndex;
    });

  return (
    <div className="record-workspace">
      <div className="workspace-stream">
        <header className="workspace-head">
          <div className="workspace-identity">
            <div
              className="company-avatar lg"
              style={{ backgroundColor: avatar.bg, color: avatar.fg }}
              aria-hidden="true"
            >
              {avatar.initials}
            </div>
            <div className="workspace-title-block">
              <div className="workspace-company-row">
                <h2 className="workspace-company">{record.company}</h2>
                <span
                  className="badge"
                  style={{
                    color: stageMeta.color,
                    backgroundColor: stageMeta.bg,
                    borderColor: stageMeta.border,
                  }}
                >
                  <span
                    className="stage-dot"
                    style={{ backgroundColor: stageMeta.color }}
                  />
                  {stageMeta.label}
                </span>
              </div>
              <span className="workspace-sub">
                <span>{record.role}</span>
                <span> · </span>
                <span className="tabular-nums" style={{ whiteSpace: "nowrap" }}>
                  {record.salary}
                </span>
                {record.district ? (
                  <span style={{ whiteSpace: "nowrap" }}> · {record.district}</span>
                ) : null}
              </span>
            </div>
          </div>

          <div className="workspace-actions">
            {safeUrl ? (
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-sm"
              >
                <span>打开 JD</span>
                <ExternalLink size={12} />
              </a>
            ) : null}

            {record.stage !== "interviewing" &&
            stageMeta.nextStage !== "interviewing" &&
            stageMeta.group !== "archive" ? (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onChangeStage(record.id, "interviewing")}
              >
                <CalendarCheck size={12} />
                <span>约到面试</span>
              </button>
            ) : null}

            {nextStageId && stageMeta.nextLabel ? (
              <button
                type="button"
                className="btn btn-sm btn-ink"
                onClick={() =>
                  onAdvanceAndNext
                    ? onAdvanceAndNext(record.id)
                    : onChangeStage(record.id, nextStageId)
                }
              >
                <span>推进：{stageMeta.nextLabel} (E)</span>
                <ArrowRight size={12} />
              </button>
            ) : null}

            <button
              type="button"
              className="icon-btn btn-danger-ghost"
              onClick={() => onDeleteRecord(record.id)}
              title="删除此机会（支持撤销）"
              aria-label="删除此机会"
            >
              <Trash2 size={13} />
            </button>
          </div>
        </header>

        {/* Pipedrive-style Next Action & Due Date Bar */}
        <section className="next-action-bar" aria-label="下一步动作">
          <div className="next-action-top">
            <span className="next-action-label">下一步</span>
            <input
              type="text"
              className="next-action-input"
              value={record.nextAction ?? ""}
              placeholder={getEffectiveNextAction(record)}
              onChange={(e) =>
                updateWithSessionUndo(
                  "nextAction",
                  { nextAction: e.target.value || undefined },
                  `撤销修改「${record.company}」下一步动作`
                )
              }
              onBlur={clearSessionUndo}
              aria-label="下一步动作"
            />
            {rotting.level !== "none" ? (
              <span className={`rotting-tag ${rotting.level} tabular-nums`}>
                {rotting.label}
              </span>
            ) : null}
          </div>

          <div className="next-action-due-row">
            <div className="due-pills">
              <span className="next-action-label">跟进截止</span>
              <button
                type="button"
                className={`due-chip ${record.nextDueDate === todayIso ? "active" : ""}`}
                onClick={() =>
                  onUpdateRecord(
                    record.id,
                    { nextDueDate: todayIso },
                    {
                      recordUndo: true,
                      undoLabel: "撤销设定今日跟进",
                      toastMessage: `已设定「${record.company}」今日跟进 (${todayIso})`,
                    }
                  )
                }
              >
                今天
              </button>
              <button
                type="button"
                className={`due-chip ${
                  record.nextDueDate === tomorrowIso ? "active" : ""
                }`}
                onClick={() =>
                  onUpdateRecord(
                    record.id,
                    { nextDueDate: tomorrowIso },
                    {
                      recordUndo: true,
                      undoLabel: "撤销设定明日跟进",
                      toastMessage: `已设定「${record.company}」明日跟进 (${tomorrowIso})`,
                    }
                  )
                }
              >
                明天
              </button>
              <button
                type="button"
                className={`due-chip ${record.nextDueDate === plus3Iso ? "active" : ""}`}
                onClick={() =>
                  onUpdateRecord(
                    record.id,
                    { nextDueDate: plus3Iso },
                    {
                      recordUndo: true,
                      undoLabel: "撤销设定 +3 天跟进",
                      toastMessage: `已设定「${record.company}」+3 天跟进 (${plus3Iso})`,
                    }
                  )
                }
              >
                +3天
              </button>
              <input
                type="date"
                className="due-date-input tabular-nums"
                value={record.nextDueDate ?? ""}
                onChange={(e) =>
                  onUpdateRecord(
                    record.id,
                    { nextDueDate: e.target.value || undefined },
                    {
                      recordUndo: true,
                      undoLabel: "撤销修改跟进截止日",
                      toastMessage: e.target.value
                        ? `已设定「${record.company}」跟进截止日 ${e.target.value}`
                        : `已清除「${record.company}」跟进截止日`,
                    }
                  )
                }
                aria-label="跟进截止日期"
              />
              {record.nextDueDate ? (
                <button
                  type="button"
                  className="due-chip"
                  onClick={() =>
                    onUpdateRecord(
                      record.id,
                      { nextDueDate: undefined },
                      {
                        recordUndo: true,
                        undoLabel: "撤销清除跟进截止日",
                        toastMessage: `已清除「${record.company}」跟进截止日`,
                      }
                    )
                  }
                >
                  清除
                </button>
              ) : null}
            </div>
            <span className="tabular-nums" style={{ fontSize: "11.5px", color: "var(--text-muted)" }}>
              最近动态：{record.lastTime || "—"}
            </span>
          </div>
        </section>

        {/* Warm Script Execution Card */}
        <section className="script-box" aria-label="沟通话术">
          <div className="script-box-head">
            <input
              type="text"
              className="script-label-input"
              value={record.scriptLabel}
              placeholder="沟通话术"
              onChange={(e) =>
                updateWithSessionUndo(
                  "scriptLabel",
                  { scriptLabel: e.target.value },
                  `撤销修改「${record.company}」话术标题`
                )
              }
              onBlur={clearSessionUndo}
              aria-label="话术标签"
            />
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
                <span>{copied ? "✓ 已复制" : "一键复制 (C)"}</span>
              </button>
            </div>
          </div>

          <textarea
            className="script-textarea"
            rows={4}
            value={record.script}
            onChange={(e) =>
              updateWithSessionUndo(
                "script",
                { script: e.target.value },
                `撤销修改「${record.company}」话术`
              )
            }
            onBlur={clearSessionUndo}
            placeholder="输入首触打招呼、二触或约面回复话术…"
          />

          {privacyMatches.length > 0 ? (
            <div className="privacy-banner" role="note">
              <div style={{ display: "flex", alignItems: "center", gap: "5px", fontWeight: 600 }}>
                <AlertTriangle size={12} />
                <span>话术隐私提醒（不阻断保存，发出前请确认）</span>
              </div>
              {privacyMatches.map((match, idx) => (
                <div key={idx}>
                  · {match.label}：<code>{match.excerpt}</code>
                </div>
              ))}
            </div>
          ) : null}
        </section>

        {/* Editorial Role Analysis & Interview Prep */}
        <section className="editorial-section">
          <h3 className="editorial-title">岗位研判与面试备战</h3>

          <div className="editorial-field-block">
            <span className="editorial-sub-label">JD 简介</span>
            <textarea
              className="editorial-textarea"
              rows={3}
              value={record.jdSummary ?? ""}
              onChange={(e) =>
                updateWithSessionUndo(
                  "jdSummary",
                  { jdSummary: e.target.value || undefined },
                  `撤销修改「${record.company}」JD 简介`
                )
              }
              onBlur={clearSessionUndo}
              placeholder="点击补充岗位职责、汇报线与硬性要求…"
            />
          </div>

          <div className="editorial-field-block">
            <span className="editorial-sub-label">重点切入方向</span>
            <textarea
              className="editorial-textarea"
              rows={2}
              value={record.pitchAngle ?? ""}
              onChange={(e) =>
                updateWithSessionUndo(
                  "pitchAngle",
                  { pitchAngle: e.target.value || undefined },
                  `撤销修改「${record.company}」切入方向`
                )
              }
              onBlur={clearSessionUndo}
              placeholder="点击补充最匹配该岗位的 1-2 个过往战果…"
            />
          </div>

          <div className="editorial-field-block">
            <span className="editorial-sub-label">
              面试详细聊的细节 ({record.interviewDetails?.length ?? 0})
            </span>
            {record.interviewDetails && record.interviewDetails.length > 0 ? (
              <ul className="interview-list">
                {record.interviewDetails.map((item, idx) => (
                  <li key={`${idx}-${item.slice(0, 12)}`} className="interview-item">
                    <span className="interview-num tabular-nums">{idx + 1}.</span>
                    <span className="interview-item-text">{item}</span>
                    <button
                      type="button"
                      className="interview-item-del"
                      onClick={() => handleRemoveInterviewDetail(idx)}
                      aria-label="删除该条面试要点"
                    >
                      <X size={12} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}

            <form onSubmit={handleAddInterviewDetail} className="inline-add-form">
              <input
                type="text"
                className="inline-add-input"
                value={detailInput}
                onChange={(e) => setDetailInput(e.target.value)}
                placeholder="+ 添加面试要点（核心项目指标或追问预案，Enter 添加）"
              />
              {detailInput.trim() ? (
                <button type="submit" className="btn btn-sm">
                  <Plus size={12} />
                  <span>添加</span>
                </button>
              ) : null}
            </form>
          </div>

          <div className="editorial-field-block">
            <span className="editorial-sub-label">推进策略</span>
            <textarea
              className="editorial-textarea"
              rows={2}
              value={record.strategy}
              onChange={(e) =>
                updateWithSessionUndo(
                  "strategy",
                  { strategy: e.target.value },
                  `撤销修改「${record.company}」推进策略`
                )
              }
              onBlur={clearSessionUndo}
              placeholder="点击补充沟通节奏与博弈策略…"
            />
          </div>
        </section>

        {/* Activity Stream */}
        <section className="editorial-section">
          <h3 className="editorial-title">
            <span>跟进时间轴</span>
            <span className="tabular-nums">{record.history.length} 条</span>
          </h3>

          <form onSubmit={handleLogSubmit} className="inline-add-form">
            <input
              ref={logInputRef}
              type="text"
              className="inline-add-input"
              value={logInput}
              onChange={(e) => setLogInput(e.target.value)}
              placeholder="输入跟进动态，按 Enter 记录…"
            />
            <button type="submit" className="btn btn-sm btn-ink">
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

          {sortedHistory.length > 0 ? (
            <div className="timeline-list">
              {sortedHistory.map(({ entry, originalIndex }) => (
                <div key={`${entry.time}-${originalIndex}`} className="timeline-item">
                  <div className="timeline-left">
                    <span className="timeline-time tabular-nums">{entry.time}</span>
                    <span className="timeline-event">{entry.event}</span>
                  </div>
                  <button
                    type="button"
                    className="timeline-del-btn"
                    onClick={() => onDeleteHistoryLog(record.id, originalIndex)}
                  >
                    删除
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
              暂无跟进动态
            </span>
          )}
        </section>

        {/* Interview Notes */}
        <section className="editorial-section">
          <h3 className="editorial-title">面试笔记</h3>
          <textarea
            className="editorial-textarea"
            rows={3}
            style={{ backgroundColor: "var(--bg-subtle)" }}
            value={record.notes ?? ""}
            onChange={(e) =>
              updateWithSessionUndo(
                "notes",
                { notes: e.target.value || undefined },
                `撤销修改「${record.company}」面试笔记`
              )
            }
            onBlur={clearSessionUndo}
            placeholder="面试复盘、团队风格、薪资结构或待确认问题（自动保存）…"
          />
        </section>
      </div>

      {/* Right Attio-Style Property Inspector */}
      <aside className="workspace-inspector" aria-label="属性面板">
        <section className="inspector-section">
          <h3 className="inspector-heading">属性</h3>
          <div className="prop-table">
            <div className="prop-row">
              <span className="prop-key">阶段</span>
              <div className="prop-val">
                <span
                  className="stage-dot"
                  style={{ backgroundColor: stageMeta.color }}
                />
                <select
                  className="prop-select"
                  value={record.stage}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (isStageId(val)) {
                      onChangeStage(record.id, val);
                    }
                  }}
                  aria-label="阶段"
                >
                  {STAGES.map((stage) => (
                    <option key={stage.id} value={stage.id}>
                      {stage.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="prop-row">
              <span className="prop-key">优先级</span>
              <div className="prop-val">
                <div className="prio-toggle" role="group" aria-label="优先级">
                  {PRIORITIES.map((p) => (
                    <button
                      key={p}
                      type="button"
                      className={`prio-opt ${record.priority === p ? "active" : ""} ${
                        p === "P0" ? "p0" : ""
                      }`}
                      onClick={() => {
                        if (isPriority(p) && record.priority !== p) {
                          onUpdateRecord(
                            record.id,
                            { priority: p },
                            { recordUndo: true, undoLabel: "撤销修改优先级" }
                          );
                        }
                      }}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="prop-row">
              <span className="prop-key">薪资</span>
              <div className="prop-val">
                <input
                  type="text"
                  className="prop-input tabular-nums"
                  value={record.salary}
                  onChange={(e) =>
                    updateWithSessionUndo(
                      "salary",
                      { salary: e.target.value },
                      `撤销修改「${record.company}」薪资`
                    )
                  }
                  onBlur={clearSessionUndo}
                  placeholder="面议"
                  aria-label="薪资展示"
                />
                <input
                  type="number"
                  min={0}
                  className="prop-input tabular-nums"
                  style={{ width: "48px", flexShrink: 0, textAlign: "right" }}
                  value={record.salaryMin}
                  onChange={(e) => {
                    const parsed = Number(e.target.value);
                    updateWithSessionUndo(
                      "salaryMin",
                      {
                        salaryMin: Number.isFinite(parsed)
                          ? Math.max(0, parsed)
                          : 0,
                      },
                      `撤销修改「${record.company}」起薪`
                    );
                  }}
                  onBlur={clearSessionUndo}
                  title="起薪下限 (K)"
                  aria-label="起薪下限"
                />
                <span
                  style={{
                    fontSize: "11px",
                    color: "var(--text-muted)",
                    flexShrink: 0,
                    paddingRight: "2px",
                  }}
                >
                  K起
                </span>
              </div>
            </div>

            <div className="prop-row">
              <span className="prop-key">区域</span>
              <div className="prop-val">
                <input
                  type="text"
                  className="prop-input"
                  value={record.district}
                  onChange={(e) =>
                    updateWithSessionUndo(
                      "district",
                      { district: e.target.value },
                      `撤销修改「${record.company}」区域`
                    )
                  }
                  onBlur={clearSessionUndo}
                  placeholder="—"
                />
              </div>
            </div>

            <div className="prop-row">
              <span className="prop-key">对接人</span>
              <div className="prop-val">
                <input
                  type="text"
                  className="prop-input"
                  value={record.recruiter}
                  onChange={(e) =>
                    updateWithSessionUndo(
                      "recruiter",
                      { recruiter: e.target.value },
                      `撤销修改「${record.company}」对接人`
                    )
                  }
                  onBlur={clearSessionUndo}
                  placeholder="—"
                />
              </div>
            </div>

            <div className="prop-row">
              <span className="prop-key">融资规模</span>
              <div className="prop-val">
                <input
                  type="text"
                  className="prop-input"
                  value={record.fundingScale}
                  title={record.fundingScale}
                  onChange={(e) =>
                    updateWithSessionUndo(
                      "fundingScale",
                      { fundingScale: e.target.value },
                      `撤销修改「${record.company}」融资规模`
                    )
                  }
                  onBlur={clearSessionUndo}
                  placeholder="—"
                />
              </div>
            </div>

            <div className="prop-row">
              <span className="prop-key">简历版本</span>
              <div className="prop-val">
                <input
                  type="text"
                  className="prop-input"
                  value={record.resumeVer}
                  onChange={(e) =>
                    updateWithSessionUndo(
                      "resumeVer",
                      { resumeVer: e.target.value },
                      `撤销修改「${record.company}」简历版本`
                    )
                  }
                  onBlur={clearSessionUndo}
                  placeholder="—"
                />
              </div>
            </div>

            <div className="prop-row">
              <span className="prop-key">办公地址</span>
              <div className="prop-val">
                <input
                  type="text"
                  className="prop-input"
                  value={record.address}
                  onChange={(e) =>
                    updateWithSessionUndo(
                      "address",
                      { address: e.target.value },
                      `撤销修改「${record.company}」地址`
                    )
                  }
                  onBlur={clearSessionUndo}
                  placeholder="—"
                />
              </div>
            </div>

            <div className="prop-row">
              <span className="prop-key">来源</span>
              <div className="prop-val">
                <input
                  type="text"
                  className="prop-input"
                  value={record.sourceType ?? ""}
                  onChange={(e) =>
                    updateWithSessionUndo(
                      "sourceType",
                      { sourceType: e.target.value || undefined },
                      `撤销修改「${record.company}」来源`
                    )
                  }
                  onBlur={clearSessionUndo}
                  placeholder="—"
                />
              </div>
            </div>

            <div className="prop-row">
              <span className="prop-key">批次</span>
              <div className="prop-val">
                <input
                  type="text"
                  className="prop-input"
                  value={record.batchTag ?? ""}
                  onChange={(e) =>
                    updateWithSessionUndo(
                      "batchTag",
                      { batchTag: e.target.value || undefined },
                      `撤销修改「${record.company}」批次`
                    )
                  }
                  onBlur={clearSessionUndo}
                  placeholder="—"
                />
              </div>
            </div>

            <div className="prop-row">
              <span className="prop-key">JD 链接</span>
              <div className="prop-val">
                <input
                  type="url"
                  className="prop-input"
                  value={record.url}
                  onChange={(e) =>
                    updateWithSessionUndo(
                      "url",
                      { url: e.target.value },
                      `撤销修改「${record.company}」链接`
                    )
                  }
                  onBlur={clearSessionUndo}
                  placeholder="https://..."
                />
                {safeUrl ? (
                  <a
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="icon-btn"
                    style={{ flexShrink: 0, width: "24px", height: "24px" }}
                    title="打开 JD 链接"
                  >
                    <ExternalLink size={11} />
                  </a>
                ) : null}
              </div>
            </div>
          </div>
        </section>

        <section className="inspector-section">
          <h3 className="inspector-heading">
            <span>排雷 4 问</span>
            <span className="tabular-nums">{completedChecksCount}/4</span>
          </h3>
          <div className="checks-list">
            {CHECK_ITEMS.map((item) => (
              <label key={item.key} className="check-row">
                <input
                  type="checkbox"
                  checked={Boolean(record.checks?.[item.key])}
                  onChange={() => onToggleCheck(record.id, item.key)}
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>
        </section>

        <section className="inspector-section">
          <h3 className="inspector-heading">标签</h3>
          {record.tags.length > 0 ? (
            <div className="tags-wrap">
              {record.tags.map((tag) => (
                <span key={tag} className="tag-chip">
                  <span>{tag}</span>
                  <button
                    type="button"
                    className="tag-chip-del"
                    onClick={() => handleRemoveTag(tag)}
                    aria-label={`移除标签 ${tag}`}
                  >
                    <X size={10} />
                  </button>
                </span>
              ))}
            </div>
          ) : null}
          <form onSubmit={handleAddTag}>
            <input
              type="text"
              className="inline-add-input"
              style={{ width: "100%" }}
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              placeholder="+ 标签（按 Enter 添加）"
            />
          </form>
        </section>
      </aside>
    </div>
  );
}

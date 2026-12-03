import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { FormEvent, TextareaHTMLAttributes } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CalendarCheck,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  PanelRight,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { getCompanyAvatar } from "../domain/avatar.ts";
import { parseTimeKey } from "../domain/filters.ts";
import { findPrivacyWarnings } from "../domain/privacy.ts";
import { getEffectiveNextAction, getRottingInfo, isUnreadHot } from "../domain/rotting.ts";
import { isPriority, isStageId, PRIORITIES, STAGE_MAP, STAGES } from "../domain/stages.ts";
import type { DueDiligenceChecks, JobRecord, StageId } from "../domain/types.ts";
import { addDaysIsoDate, formatIsoDate } from "../domain/validation.ts";
import type { UpdateJobOptions } from "../state/useCareerStore.ts";
import {
  copyTextToClipboard,
  formatCompactTime,
  formatDueTriggerLabel,
  getSafeExternalUrl,
} from "./uiHelpers.ts";

interface RecordWorkspaceProps {
  record: JobRecord;
  privacyKeywords: readonly string[];
  inspectorOpen: boolean;
  onSetInspectorOpen: (open: boolean) => void;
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

type WorkspaceTab = "overview" | "interview" | "history";
type RibbonMenu = "stage" | "priority" | "reminder";

const PRIORITY_MENU_DESC: Record<(typeof PRIORITIES)[number], string> = {
  P0: "核心优先",
  P1: "重点跟进",
  P2: "常规观察",
};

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

type InspectorTextKey =
  | "district"
  | "recruiter"
  | "fundingScale"
  | "resumeVer"
  | "address"
  | "sourceType"
  | "batchTag";

const INSPECTOR_TEXT_FIELDS: readonly {
  key: InspectorTextKey;
  label: string;
  undoFieldLabel: string;
  optional?: boolean;
  showTitle?: boolean;
}[] = [
  { key: "district", label: "区域", undoFieldLabel: "区域" },
  { key: "recruiter", label: "对接人", undoFieldLabel: "对接人" },
  { key: "fundingScale", label: "融资规模", undoFieldLabel: "融资规模", showTitle: true },
  { key: "resumeVer", label: "简历版本", undoFieldLabel: "简历版本" },
  { key: "address", label: "办公地址", undoFieldLabel: "地址" },
  { key: "sourceType", label: "来源", undoFieldLabel: "来源", optional: true },
  { key: "batchTag", label: "批次", undoFieldLabel: "批次", optional: true },
];

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

interface AutoTextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  value: string;
  minRows?: number;
}

function AutoTextarea({ value, minRows = 2, ...props }: AutoTextareaProps) {
  const ref = useRef<HTMLTextAreaElement | null>(null);
  const estimatedRows = Math.max(minRows, value ? value.split("\n").length : minRows);

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    if (el.scrollHeight > 0) {
      el.style.height = `${el.scrollHeight}px`;
    }
  }, [value]);

  return <textarea ref={ref} rows={estimatedRows} value={value} {...props} />;
}

export function RecordWorkspace({
  record,
  privacyKeywords,
  inspectorOpen,
  onSetInspectorOpen,
  onChangeStage,
  onAdvanceAndNext,
  onUpdateRecord,
  onDeleteRecord,
  onAddHistoryLog,
  onDeleteHistoryLog,
  onToggleCheck,
  onCopySuccess,
}: RecordWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("overview");
  const [openRibbonMenu, setOpenRibbonMenu] = useState<RibbonMenu | null>(null);
  const [scriptEditorOpen, setScriptEditorOpen] = useState(false);
  const [logInput, setLogInput] = useState("");
  const [detailInput, setDetailInput] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [copied, setCopied] = useState(false);

  const logInputRef = useRef<HTMLInputElement | null>(null);
  const ribbonRef = useRef<HTMLDivElement | null>(null);
  const undoSessionRef = useRef<string | null>(null);

  useEffect(() => {
    setActiveTab("overview");
    setOpenRibbonMenu(null);
    setScriptEditorOpen(false);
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

  useEffect(() => {
    if (!openRibbonMenu) return;
    const handleMouseDown = (event: MouseEvent) => {
      if (
        ribbonRef.current &&
        event.target instanceof Node &&
        !ribbonRef.current.contains(event.target)
      ) {
        setOpenRibbonMenu(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenRibbonMenu(null);
      }
    };
    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [openRibbonMenu]);

  const avatar = getCompanyAvatar(record.company);
  const stageMeta = STAGE_MAP[record.stage];
  const nextStageId = stageMeta.nextStage;
  const hot = isUnreadHot(record);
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

  const handleSetDueDate = (nextDueDate: string | undefined, toastMessage: string) => {
    onUpdateRecord(
      record.id,
      { nextDueDate },
      {
        recordUndo: true,
        undoLabel: nextDueDate ? "撤销设置跟进提醒" : "撤销清除跟进提醒",
        toastMessage,
      }
    );
    setOpenRibbonMenu(null);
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
  const interviewCount = record.interviewDetails?.length ?? 0;

  const sortedHistory = record.history
    .map((entry, originalIndex) => ({ entry, originalIndex }))
    .sort((a, b) => {
      const diff = parseTimeKey(b.entry.time) - parseTimeKey(a.entry.time);
      return diff !== 0 ? diff : a.originalIndex - b.originalIndex;
    });

  const dueLabel = formatDueTriggerLabel(
    record.nextDueDate,
    rotting,
    todayIso,
    tomorrowIso
  );
  const dueClass = rotting.isOverdue
    ? "is-overdue"
    : rotting.level !== "none"
      ? "is-rotting"
      : record.nextDueDate
        ? "has-due"
        : "";

  const hasScript = record.script.trim().length > 0;
  const hasPitch = Boolean(record.pitchAngle?.trim());
  const hasJd = Boolean(record.jdSummary?.trim());
  const hasStrategy = record.strategy.trim().length > 0;

  const renderQuickLogComposer = (standalone = false) => (
    <div
      className="quick-log-section"
      style={standalone ? { borderTop: "none", paddingTop: 0 } : undefined}
    >
      <form onSubmit={handleLogSubmit} className="inline-add-form">
        <input
          ref={logInputRef}
          type="text"
          className="inline-add-input"
          value={logInput}
          onChange={(e) => setLogInput(e.target.value)}
          placeholder={
            standalone ? "输入跟进动态，按 Enter 记录…" : "记录一条跟进动态，按 Enter 保存…"
          }
        />
        {standalone || logInput.trim() ? (
          <button type="submit" className="btn btn-sm btn-ink">
            记录
          </button>
        ) : null}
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
    </div>
  );

  return (
    <div className={`record-workspace ${inspectorOpen ? "inspector-open" : ""}`}>
      <div className="workspace-stream">
        <div className="workspace-stream-inner">
          <header className="workspace-hero">
            <div className="workspace-identity">
              <div
                className="company-avatar hero"
                style={{ backgroundColor: avatar.bg, color: avatar.fg }}
                aria-hidden="true"
              >
                {avatar.initials}
              </div>
              <div className="workspace-title-block">
                <h2 className="workspace-company">{record.company}</h2>
                <span className="workspace-role">{record.role}</span>
              </div>
            </div>

            {/* Inline Property Ribbon */}
            <div className="property-ribbon" ref={ribbonRef}>
              <div className="ribbon-menu-wrap">
                <button
                  type="button"
                  className={`ribbon-menu-trigger ${
                    openRibbonMenu === "stage" ? "open" : ""
                  }`}
                  aria-label="当前阶段"
                  aria-haspopup="menu"
                  aria-expanded={openRibbonMenu === "stage"}
                  onClick={() =>
                    setOpenRibbonMenu((prev) => (prev === "stage" ? null : "stage"))
                  }
                >
                  <span
                    className="stage-dot"
                    style={{ backgroundColor: stageMeta.color }}
                    aria-hidden="true"
                  />
                  <span>{stageMeta.label}</span>
                  <ChevronDown size={12} className="ribbon-caret" aria-hidden="true" />
                </button>
                {openRibbonMenu === "stage" ? (
                  <div className="ribbon-menu-popover" role="menu" aria-label="切换阶段">
                    {STAGES.map((stage) => {
                      const active = stage.id === record.stage;
                      return (
                        <button
                          key={stage.id}
                          type="button"
                          role="menuitemradio"
                          aria-checked={active}
                          className={`ribbon-menu-item ${active ? "active" : ""}`}
                          onClick={() => {
                            if (stage.id !== record.stage) {
                              onChangeStage(record.id, stage.id);
                            }
                            setOpenRibbonMenu(null);
                          }}
                        >
                          <span
                            className="stage-dot"
                            style={{ backgroundColor: stage.color }}
                            aria-hidden="true"
                          />
                          <span className="ribbon-menu-label">{stage.label}</span>
                          {active ? <Check size={12} className="ribbon-menu-check" /> : null}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>

              <div className="ribbon-menu-wrap">
                <button
                  type="button"
                  className={`ribbon-menu-trigger ${
                    openRibbonMenu === "priority" ? "open" : ""
                  }`}
                  aria-label="当前优先级"
                  aria-haspopup="menu"
                  aria-expanded={openRibbonMenu === "priority"}
                  style={{
                    color:
                      record.priority === "P0"
                        ? "var(--p0-color)"
                        : "var(--text-secondary)",
                    fontWeight: record.priority === "P0" ? 600 : 500,
                  }}
                  onClick={() =>
                    setOpenRibbonMenu((prev) =>
                      prev === "priority" ? null : "priority"
                    )
                  }
                >
                  <span>{record.priority}</span>
                  <ChevronDown size={12} className="ribbon-caret" aria-hidden="true" />
                </button>
                {openRibbonMenu === "priority" ? (
                  <div
                    className="ribbon-menu-popover compact"
                    role="menu"
                    aria-label="切换优先级"
                  >
                    {PRIORITIES.map((p) => {
                      const active = p === record.priority;
                      return (
                        <button
                          key={p}
                          type="button"
                          role="menuitemradio"
                          aria-checked={active}
                          className={`ribbon-menu-item ${active ? "active" : ""}`}
                          onClick={() => {
                            if (p !== record.priority) {
                              onUpdateRecord(
                                record.id,
                                { priority: p },
                                { recordUndo: true, undoLabel: "撤销修改优先级" }
                              );
                            }
                            setOpenRibbonMenu(null);
                          }}
                        >
                          <span
                            className="ribbon-menu-prio"
                            style={{
                              color:
                                p === "P0"
                                  ? "var(--p0-color)"
                                  : "var(--text-primary)",
                            }}
                          >
                            {p}
                          </span>
                          <span className="ribbon-menu-desc">
                            {PRIORITY_MENU_DESC[p]}
                          </span>
                          {active ? <Check size={12} className="ribbon-menu-check" /> : null}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>

              <span className="ribbon-sep" aria-hidden="true">·</span>

              <button
                type="button"
                className="ribbon-meta-btn tabular-nums"
                onClick={() => onSetInspectorOpen(true)}
                title="点击编辑薪资与档案属性"
              >
                {record.salary}
              </button>

              {record.district && record.district !== "未填写" ? (
                <>
                  <span className="ribbon-sep" aria-hidden="true">·</span>
                  <button
                    type="button"
                    className="ribbon-meta-btn"
                    onClick={() => onSetInspectorOpen(true)}
                    title="点击编辑区域与地址"
                  >
                    {record.district}
                  </button>
                </>
              ) : null}

              {record.recruiter ? (
                <>
                  <span className="ribbon-sep" aria-hidden="true">·</span>
                  <button
                    type="button"
                    className="ribbon-meta-btn"
                    onClick={() => onSetInspectorOpen(true)}
                    title="点击编辑对接人"
                  >
                    {record.recruiter}
                  </button>
                </>
              ) : null}

              <div className="reminder-wrap">
                <button
                  type="button"
                  className={`reminder-btn tabular-nums ${dueClass}`}
                  onClick={() =>
                    setOpenRibbonMenu((prev) =>
                      prev === "reminder" ? null : "reminder"
                    )
                  }
                  aria-expanded={openRibbonMenu === "reminder"}
                >
                  <Calendar size={12} />
                  <span>{dueLabel}</span>
                </button>

                {openRibbonMenu === "reminder" ? (
                  <div className="reminder-popover" role="dialog" aria-label="设置跟进提醒">
                    <span className="reminder-popover-title">跟进提醒日期</span>
                    <div className="reminder-quick-row">
                      <button
                        type="button"
                        className={`reminder-quick-btn ${
                          record.nextDueDate === todayIso ? "active" : ""
                        }`}
                        onClick={() =>
                          handleSetDueDate(
                            todayIso,
                            `已设定「${record.company}」今日跟进 (${todayIso})`
                          )
                        }
                      >
                        今天
                      </button>
                      <button
                        type="button"
                        className={`reminder-quick-btn ${
                          record.nextDueDate === tomorrowIso ? "active" : ""
                        }`}
                        onClick={() =>
                          handleSetDueDate(
                            tomorrowIso,
                            `已设定「${record.company}」明日跟进 (${tomorrowIso})`
                          )
                        }
                      >
                        明天
                      </button>
                      <button
                        type="button"
                        className={`reminder-quick-btn ${
                          record.nextDueDate === plus3Iso ? "active" : ""
                        }`}
                        onClick={() =>
                          handleSetDueDate(
                            plus3Iso,
                            `已设定「${record.company}」+3 天跟进 (${plus3Iso})`
                          )
                        }
                      >
                        +3天
                      </button>
                    </div>
                    <div className="reminder-date-row">
                      <input
                        type="date"
                        className="reminder-date-input tabular-nums"
                        value={record.nextDueDate ?? ""}
                        onChange={(e) => {
                          const val = e.target.value || undefined;
                          handleSetDueDate(
                            val,
                            val
                              ? `已设定「${record.company}」跟进截止日 ${val}`
                              : `已清除「${record.company}」跟进截止日`
                          );
                        }}
                        aria-label="自定义跟进提醒日期"
                      />
                      {record.nextDueDate ? (
                        <button
                          type="button"
                          className="btn btn-xs btn-ghost"
                          onClick={() =>
                            handleSetDueDate(
                              undefined,
                              `已清除「${record.company}」跟进截止日`
                            )
                          }
                        >
                          清除
                        </button>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Clean Action Row */}
            <div className="workspace-actions">
              {nextStageId && stageMeta.nextLabel ? (
                <button
                  type="button"
                  className="btn btn-ink"
                  onClick={() =>
                    onAdvanceAndNext
                      ? onAdvanceAndNext(record.id)
                      : onChangeStage(record.id, nextStageId)
                  }
                  title="推进到下一阶段 (E)"
                >
                  <span>推进：{stageMeta.nextLabel}</span>
                  <ArrowRight size={13} />
                </button>
              ) : null}

              {record.stage !== "interviewing" &&
              stageMeta.nextStage !== "interviewing" &&
              stageMeta.group !== "archive" ? (
                <button
                  type="button"
                  className="btn"
                  onClick={() => onChangeStage(record.id, "interviewing")}
                >
                  <CalendarCheck size={13} />
                  <span>约到面试</span>
                </button>
              ) : null}

              {safeUrl ? (
                <a
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn"
                >
                  <span>打开 JD</span>
                  <ExternalLink size={12} />
                </a>
              ) : null}

              <button
                type="button"
                className={`btn ${inspectorOpen ? "btn-active" : ""}`}
                onClick={() => onSetInspectorOpen(!inspectorOpen)}
                aria-pressed={inspectorOpen}
                title="切换右侧档案与排雷面板 (I)"
              >
                <PanelRight size={13} />
                <span className="tabular-nums">档案与排雷 ({completedChecksCount}/4)</span>
              </button>

              <button
                type="button"
                className="icon-btn btn-danger-ghost"
                onClick={() => onDeleteRecord(record.id)}
                title="删除此机会（支持撤销）"
                aria-label="删除此机会"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </header>

          {/* Underlined Internal Tabs */}
          <nav className="workspace-tabs" role="tablist" aria-label="详情板块切换">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "overview"}
              className={`workspace-tab-btn ${activeTab === "overview" ? "active" : ""}`}
              onClick={() => setActiveTab("overview")}
            >
              <span>当前推进</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "interview"}
              className={`workspace-tab-btn ${activeTab === "interview" ? "active" : ""}`}
              onClick={() => setActiveTab("interview")}
            >
              <span>岗位与面试</span>
              {interviewCount > 0 ? (
                <span className="workspace-tab-count tabular-nums">{interviewCount}</span>
              ) : null}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "history"}
              className={`workspace-tab-btn ${activeTab === "history" ? "active" : ""}`}
              onClick={() => setActiveTab("history")}
            >
              <span>跟进记录</span>
              <span className="workspace-tab-count tabular-nums">
                {record.history.length}
              </span>
            </button>
          </nav>

          {/* Tab 1: 当前推进 */}
          {activeTab === "overview" ? (
            <div className="workspace-tab-body">
              {record.lastStatus.trim() ? (
                <div className={`status-strip ${hot ? "hot" : ""}`}>
                  <div className="status-strip-main">
                    {hot ? <span className="status-strip-tag">未读</span> : null}
                    <span>{record.lastStatus}</span>
                  </div>
                  <span className="status-strip-time tabular-nums">
                    {formatCompactTime(record.lastTime)}
                  </span>
                </div>
              ) : null}

              <div className="next-action-line">
                <ArrowRight size={14} className="next-action-icon" aria-hidden="true" />
                <span className="next-action-prefix">下一步：</span>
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
              </div>

              {hasScript || scriptEditorOpen ? (
                <section className="script-card" aria-label="沟通话术">
                  <div className="script-card-head">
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
                    <div className="script-card-meta">
                      <span className="script-char-count tabular-nums">
                        {record.script.length} 字
                      </span>
                      <button
                        type="button"
                        className={`copy-btn ${copied ? "copied" : ""}`}
                        onClick={() => void handleCopyScript()}
                      >
                        {copied ? <Check size={12} /> : <Copy size={12} />}
                        <span>{copied ? "✓ 已复制" : "复制话术"}</span>
                      </button>
                    </div>
                  </div>

                  <AutoTextarea
                    className="script-textarea"
                    minRows={2}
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
              ) : (
                <button
                  type="button"
                  className="add-script-trigger"
                  onClick={() => setScriptEditorOpen(true)}
                >
                  <Plus size={13} />
                  <span>添加沟通话术</span>
                </button>
              )}

              {hasPitch ? (
                <section className="editorial-block">
                  <span className="editorial-block-label">重点切入方向</span>
                  <AutoTextarea
                    className="editorial-prose-input"
                    minRows={2}
                    value={record.pitchAngle ?? ""}
                    onChange={(e) =>
                      updateWithSessionUndo(
                        "pitchAngle",
                        { pitchAngle: e.target.value || undefined },
                        `撤销修改「${record.company}」切入方向`
                      )
                    }
                    onBlur={clearSessionUndo}
                    placeholder="补充最匹配该岗位的 1-2 个过往战果…"
                  />
                </section>
              ) : null}

              {hasJd ? (
                <section className="editorial-block">
                  <span className="editorial-block-label">JD 简介</span>
                  <AutoTextarea
                    className="editorial-prose-input"
                    minRows={2}
                    value={record.jdSummary ?? ""}
                    onChange={(e) =>
                      updateWithSessionUndo(
                        "jdSummary",
                        { jdSummary: e.target.value || undefined },
                        `撤销修改「${record.company}」JD 简介`
                      )
                    }
                    onBlur={clearSessionUndo}
                    placeholder="补充岗位职责、汇报线与硬性要求…"
                  />
                </section>
              ) : null}

              {interviewCount > 0 ? (
                <button
                  type="button"
                  className="editorial-jump-link"
                  onClick={() => setActiveTab("interview")}
                >
                  <span>查看 {interviewCount} 条面试深聊要点</span>
                  <ArrowRight size={13} />
                </button>
              ) : null}

              {hasStrategy ? (
                <section className="editorial-block">
                  <span className="editorial-block-label">推进策略</span>
                  <AutoTextarea
                    className="editorial-prose-input"
                    minRows={2}
                    value={record.strategy}
                    onChange={(e) =>
                      updateWithSessionUndo(
                        "strategy",
                        { strategy: e.target.value },
                        `撤销修改「${record.company}」推进策略`
                      )
                    }
                    onBlur={clearSessionUndo}
                    placeholder="补充沟通节奏与博弈策略…"
                  />
                </section>
              ) : null}

              {renderQuickLogComposer()}
            </div>
          ) : null}

          {/* Tab 2: 岗位与面试 */}
          {activeTab === "interview" ? (
            <div className="workspace-tab-body" style={{ gap: "24px" }}>
              <section className="editorial-block">
                <span className="editorial-block-label">JD 简介</span>
                <AutoTextarea
                  className="editorial-prose-input"
                  minRows={3}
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
              </section>

              <section className="editorial-block">
                <span className="editorial-block-label">重点切入方向</span>
                <AutoTextarea
                  className="editorial-prose-input"
                  minRows={2}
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
              </section>

              <section className="editorial-block">
                <span className="editorial-block-label">
                  面试详细聊的细节 ({interviewCount})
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
              </section>

              <section className="editorial-block">
                <span className="editorial-block-label">推进策略</span>
                <AutoTextarea
                  className="editorial-prose-input"
                  minRows={2}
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
              </section>

              <section className="editorial-block">
                <span className="editorial-block-label">面试笔记</span>
                <AutoTextarea
                  className="editorial-prose-input"
                  minRows={3}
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
          ) : null}

          {activeTab === "history" ? (
            <div className="workspace-tab-body">
              {renderQuickLogComposer(true)}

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
                <span style={{ fontSize: "12.5px", color: "var(--text-muted)" }}>
                  暂无跟进记录
                </span>
              )}
            </div>
          ) : null}
        </div>
      </div>

      {/* On-Demand Right Property Inspector Sheet (300px) */}
      {inspectorOpen ? (
        <aside className="workspace-inspector" aria-label="档案属性面板">
          <div className="inspector-head">
            <h3 className="inspector-head-title">档案与排雷</h3>
            <button
              type="button"
              className="icon-btn ghost"
              onClick={() => onSetInspectorOpen(false)}
              aria-label="关闭档案面板"
              title="关闭面板 (I)"
            >
              <X size={14} />
            </button>
          </div>

          <section className="inspector-section">
            <h4 className="inspector-heading">属性</h4>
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

              {INSPECTOR_TEXT_FIELDS.map((field) => {
                const rawVal = record[field.key] ?? "";
                return (
                  <div key={field.key} className="prop-row">
                    <span className="prop-key">{field.label}</span>
                    <div className="prop-val">
                      <input
                        type="text"
                        className="prop-input"
                        value={rawVal}
                        title={field.showTitle ? rawVal : undefined}
                        onChange={(e) =>
                          updateWithSessionUndo(
                            field.key,
                            {
                              [field.key]: field.optional
                                ? e.target.value || undefined
                                : e.target.value,
                            },
                            `撤销修改「${record.company}」${field.undoFieldLabel}`
                          )
                        }
                        onBlur={clearSessionUndo}
                        placeholder="—"
                      />
                    </div>
                  </div>
                );
              })}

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
                      className="icon-btn ghost"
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
            <h4 className="inspector-heading">
              <span>排雷 4 问</span>
              <span className="tabular-nums">{completedChecksCount}/4</span>
            </h4>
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
            <h4 className="inspector-heading">标签</h4>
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
                style={{ width: "100%", height: "30px" }}
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                placeholder="+ 标签（按 Enter 添加）"
              />
            </form>
          </section>
        </aside>
      ) : null}
    </div>
  );
}

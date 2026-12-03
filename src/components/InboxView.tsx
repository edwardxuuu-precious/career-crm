import { useEffect, useRef } from "react";
import { getCompanyAvatar } from "../domain/avatar.ts";
import { getEffectiveNextAction, getRottingInfo, isUnreadHot } from "../domain/rotting.ts";
import { STAGE_MAP } from "../domain/stages.ts";
import type {
  DueDiligenceChecks,
  JobRecord,
  SortField,
  StageId,
} from "../domain/types.ts";
import type { InboxTab, UpdateJobOptions } from "../state/useCareerStore.ts";
import { RecordWorkspace } from "./RecordWorkspace.tsx";

interface InboxViewProps {
  queueRecords: JobRecord[];
  activeRecord: JobRecord | null;
  inboxTab: InboxTab;
  sortBy: SortField;
  privacyKeywords: readonly string[];
  onChangeTab: (tab: InboxTab) => void;
  onSelectRecord: (id: string) => void;
  onChangeStage: (id: string, nextStage: StageId) => void;
  onAdvanceAndNext: (id: string) => void;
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
  onResetToAll: () => void;
}

const SORT_LABELS: Record<SortField, string> = {
  urgency: "按紧急度排序",
  priority: "按优先级排序",
  time: "按最近动态排序",
  salary: "按起薪排序",
  company: "按公司名排序",
};

export function InboxView({
  queueRecords,
  activeRecord,
  inboxTab,
  sortBy,
  privacyKeywords,
  onChangeTab,
  onSelectRecord,
  onChangeStage,
  onAdvanceAndNext,
  onUpdateRecord,
  onDeleteRecord,
  onAddHistoryLog,
  onDeleteHistoryLog,
  onToggleCheck,
  onCopySuccess,
  onResetToAll,
}: InboxViewProps) {
  const rowRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    if (!activeRecord) return;
    rowRefs.current[activeRecord.id]?.scrollIntoView({ block: "nearest" });
  }, [activeRecord?.id]);

  const sortHint =
    inboxTab === "urgent"
      ? "按紧急度排序"
      : inboxTab === "backlog"
        ? "按优先级排序"
        : SORT_LABELS[sortBy];

  return (
    <section className="inbox-layout" aria-label="今日收件箱作战台">
      <div className="inbox-queue-pane">
        <div className="inbox-queue-head">
          <div className="inbox-tabs" role="tablist" aria-label="收件箱队列切换">
            <button
              type="button"
              role="tab"
              aria-selected={inboxTab === "urgent"}
              className={`inbox-tab-btn ${inboxTab === "urgent" ? "active" : ""}`}
              onClick={() => onChangeTab("urgent")}
            >
              优先待办
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={inboxTab === "filtered"}
              className={`inbox-tab-btn ${inboxTab === "filtered" ? "active" : ""}`}
              onClick={() => onChangeTab("filtered")}
            >
              当前筛选
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={inboxTab === "backlog"}
              className={`inbox-tab-btn ${inboxTab === "backlog" ? "active" : ""}`}
              onClick={() => onChangeTab("backlog")}
            >
              待投递
            </button>
          </div>

          <div className="inbox-queue-meta">
            <span>{sortHint}</span>
            <span className="tabular-nums">{queueRecords.length} 条 · J/K 切换</span>
          </div>
        </div>

        <div className="inbox-queue-list" role="listbox" aria-label="机会队列">
          {queueRecords.length === 0 ? (
            <div className="empty-state">
              <h3>当前队列暂无匹配机会</h3>
              <p>可切换顶部队列标签，或重置为全部机会列表。</p>
              <button
                type="button"
                className="btn btn-sm"
                onClick={onResetToAll}
              >
                查看全部机会
              </button>
            </div>
          ) : (
            queueRecords.map((record) => {
              const selected = activeRecord?.id === record.id;
              const hot = isUnreadHot(record);
              const rotting = getRottingInfo(record);
              const avatar = getCompanyAvatar(record.company);
              const stageMeta = STAGE_MAP[record.stage];
              const subLine =
                record.nextAction?.trim() ||
                record.lastStatus ||
                getEffectiveNextAction(record);

              return (
                <button
                  key={record.id}
                  ref={(el) => {
                    rowRefs.current[record.id] = el;
                  }}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={`inbox-row ${selected ? "selected" : ""} ${
                    hot ? "is-hot" : rotting.level !== "none" ? "is-rotting" : ""
                  }`}
                  onClick={() => onSelectRecord(record.id)}
                >
                  <div className="inbox-row-top">
                    <div className="inbox-row-company-wrap">
                      <span
                        className="company-avatar sm"
                        style={{ backgroundColor: avatar.bg, color: avatar.fg }}
                        aria-hidden="true"
                      >
                        {avatar.initials}
                      </span>
                      {hot ? <span className="pulse-dot" title="未读急回" /> : null}
                      <span className="inbox-row-company">{record.company}</span>
                    </div>
                    <span
                      className={`inbox-row-salary tabular-nums ${
                        record.salaryMin >= 30 ? "high" : ""
                      }`}
                    >
                      {record.salary}
                    </span>
                  </div>

                  <div className="inbox-row-mid">
                    <span className="inbox-row-role">{record.role}</span>
                    <span className="inbox-row-stage">
                      <span
                        className="stage-dot"
                        style={{ backgroundColor: stageMeta.color }}
                      />
                      <span>{stageMeta.label}</span>
                      <span
                        style={{
                          color:
                            record.priority === "P0"
                              ? "var(--p0-color)"
                              : "var(--text-muted)",
                          fontWeight: record.priority === "P0" ? 600 : 400,
                        }}
                      >
                        · {record.priority}
                      </span>
                    </span>
                  </div>

                  <div className="inbox-row-bot">
                    <span className={`inbox-row-status ${hot ? "hot" : ""}`}>
                      {subLine}
                    </span>
                    {rotting.level !== "none" ? (
                      <span className={`rotting-tag ${rotting.level} tabular-nums`}>
                        {rotting.label}
                      </span>
                    ) : (
                      <span className="inbox-row-time tabular-nums">
                        {record.lastTime}
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      <div className="inbox-detail-pane">
        {activeRecord ? (
          <RecordWorkspace
            record={activeRecord}
            privacyKeywords={privacyKeywords}
            onChangeStage={onChangeStage}
            onAdvanceAndNext={onAdvanceAndNext}
            onUpdateRecord={onUpdateRecord}
            onDeleteRecord={onDeleteRecord}
            onAddHistoryLog={onAddHistoryLog}
            onDeleteHistoryLog={onDeleteHistoryLog}
            onToggleCheck={onToggleCheck}
            onCopySuccess={onCopySuccess}
          />
        ) : (
          <div className="empty-state">
            <h3>从左侧选择一家企业开始推进</h3>
            <p>支持 J / K 快捷键上下切换，E 推进阶段，C 复制话术。</p>
          </div>
        )}
      </div>
    </section>
  );
}

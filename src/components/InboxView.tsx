import { useEffect, useRef } from "react";
import { getRottingInfo, isUnreadHot } from "../domain/rotting.ts";
import type { DueDiligenceChecks, JobRecord, StageId } from "../domain/types.ts";
import type { InboxTab, UpdateJobOptions } from "../state/useCareerStore.ts";
import { RecordWorkspace } from "./RecordWorkspace.tsx";
import { formatCompactRottingLabel, formatCompactTime } from "./uiHelpers.ts";

interface InboxViewProps {
  queueRecords: JobRecord[];
  activeRecord: JobRecord | null;
  inboxTab: InboxTab;
  inspectorOpen: boolean;
  privacyKeywords: readonly string[];
  onChangeTab: (tab: InboxTab) => void;
  onSelectRecord: (id: string) => void;
  onSetInspectorOpen: (open: boolean) => void;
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

export function InboxView({
  queueRecords,
  activeRecord,
  inboxTab,
  inspectorOpen,
  privacyKeywords,
  onChangeTab,
  onSelectRecord,
  onSetInspectorOpen,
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

  return (
    <section className="inbox-layout" aria-label="收件箱工作台">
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
              优先
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={inboxTab === "filtered"}
              className={`inbox-tab-btn ${inboxTab === "filtered" ? "active" : ""}`}
              onClick={() => onChangeTab("filtered")}
            >
              全部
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
          <span className="inbox-queue-count tabular-nums">{queueRecords.length}</span>
        </div>

        <div className="inbox-queue-list" role="listbox" aria-label="机会队列">
          {queueRecords.length === 0 ? (
            <div className="empty-state">
              <h3>当前队列暂无匹配机会</h3>
              <p>可切换队列标签，或重置为全部机会列表。</p>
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

              const signalText = hot
                ? "未读"
                : rotting.level !== "none"
                  ? formatCompactRottingLabel(rotting)
                  : formatCompactTime(record.lastTime);

              const signalClass = hot
                ? "hot"
                : rotting.level !== "none"
                  ? "rotting"
                  : "";

              return (
                <button
                  key={record.id}
                  ref={(el) => {
                    rowRefs.current[record.id] = el;
                  }}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={`inbox-row ${selected ? "selected" : ""}`}
                  onClick={() => onSelectRecord(record.id)}
                >
                  <div className="inbox-row-line1">
                    <div className="inbox-row-company-wrap">
                      {hot ? (
                        <span className="signal-dot hot" aria-label="未读" />
                      ) : rotting.level !== "none" ? (
                        <span className="signal-dot rotting" aria-label="待跟进" />
                      ) : null}
                      <span className="inbox-row-company">{record.company}</span>
                    </div>
                    <span className={`inbox-row-signal tabular-nums ${signalClass}`}>
                      {signalText}
                    </span>
                  </div>

                  <div className="inbox-row-line2">
                    <span className="inbox-row-role">{record.role}</span>
                    <span className="inbox-row-salary tabular-nums">{record.salary}</span>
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
            inspectorOpen={inspectorOpen}
            onSetInspectorOpen={onSetInspectorOpen}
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
            <p>支持 J / K 切换机会，E 推进阶段，C 复制话术，I 打开档案面板。</p>
          </div>
        )}
      </div>
    </section>
  );
}

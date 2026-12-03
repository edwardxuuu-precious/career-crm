import { ChevronLeft, ChevronRight, Info, X } from "lucide-react";
import type { DueDiligenceChecks, JobRecord, StageId } from "../domain/types.ts";
import type { UpdateJobOptions } from "../state/useCareerStore.ts";
import { RecordWorkspace } from "./RecordWorkspace.tsx";

interface DetailDrawerProps {
  record: JobRecord | null;
  privacyKeywords: readonly string[];
  activeIndex: number;
  totalFiltered: number;
  inspectorOpen: boolean;
  onSetInspectorOpen: (open: boolean) => void;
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

export function DetailDrawer({
  record,
  privacyKeywords,
  activeIndex,
  totalFiltered,
  inspectorOpen,
  onSetInspectorOpen,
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
  if (!record) return null;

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
              className="icon-btn ghost"
              onClick={() => onNavigate("prev")}
              disabled={totalFiltered === 0 || activeIndex === 0}
              title="上一条 (← / K)"
              aria-label="上一条"
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              className="icon-btn ghost"
              onClick={() => onNavigate("next")}
              disabled={
                totalFiltered === 0 ||
                (activeIndex >= 0 && activeIndex >= totalFiltered - 1)
              }
              title="下一条 (→ / J)"
              aria-label="下一条"
            >
              <ChevronRight size={15} />
            </button>
            <span className="drawer-index tabular-nums">
              {activeIndex >= 0
                ? `${activeIndex + 1} / ${totalFiltered}`
                : `共 ${totalFiltered} 条`}
            </span>
          </div>

          <div className="drawer-actions">
            <button
              type="button"
              className={`btn btn-sm btn-ghost ${inspectorOpen ? "is-open" : ""}`}
              onClick={() => onSetInspectorOpen(!inspectorOpen)}
              aria-pressed={inspectorOpen}
              title="打开/关闭档案属性面板 (I)"
            >
              <span>档案</span>
              <Info size={13} />
            </button>

            <button
              type="button"
              className="icon-btn ghost"
              onClick={onClose}
              aria-label="关闭详情"
              title="关闭 (Esc)"
            >
              <X size={15} />
            </button>
          </div>
        </header>

        <RecordWorkspace
          record={record}
          privacyKeywords={privacyKeywords}
          inspectorOpen={inspectorOpen}
          onSetInspectorOpen={onSetInspectorOpen}
          onChangeStage={onChangeStage}
          onUpdateRecord={onUpdateRecord}
          onDeleteRecord={onDeleteRecord}
          onAddHistoryLog={onAddHistoryLog}
          onDeleteHistoryLog={onDeleteHistoryLog}
          onToggleCheck={onToggleCheck}
          onCopySuccess={onCopySuccess}
        />
      </aside>
    </div>
  );
}

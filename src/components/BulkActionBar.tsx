import { isPriority, isStageId, PRIORITIES, STAGES } from "../domain/stages.ts";
import type { Priority, StageId } from "../domain/types.ts";
import { addDaysIsoDate, formatIsoDate } from "../domain/validation.ts";

interface BulkActionBarProps {
  selectedCount: number;
  onBulkChangeStage: (nextStage: StageId) => void;
  onBulkChangePriority: (priority: Priority) => void;
  onBulkSetDueDate: (nextDueDate?: string) => void;
  onBulkDelete: () => void;
  onClearSelection: () => void;
}

export function BulkActionBar({
  selectedCount,
  onBulkChangeStage,
  onBulkChangePriority,
  onBulkSetDueDate,
  onBulkDelete,
  onClearSelection,
}: BulkActionBarProps) {
  if (selectedCount === 0) return null;

  return (
    <div className="bulk-bar" role="region" aria-label="批量操作栏">
      <span className="bulk-count tabular-nums">已选 {selectedCount} 家</span>
      <span className="bulk-divider" />

      <select
        className="bulk-select"
        aria-label="批量改阶段"
        value=""
        onChange={(e) => {
          const val = e.target.value;
          if (isStageId(val)) {
            onBulkChangeStage(val);
          }
        }}
      >
        <option value="" disabled>
          批量改阶段 ▾
        </option>
        {STAGES.map((stage) => (
          <option key={stage.id} value={stage.id}>
            {stage.label}
          </option>
        ))}
      </select>

      <select
        className="bulk-select"
        aria-label="批量改优先级"
        value=""
        onChange={(e) => {
          const val = e.target.value;
          if (isPriority(val)) {
            onBulkChangePriority(val);
          }
        }}
      >
        <option value="" disabled>
          批量改优先级 ▾
        </option>
        {PRIORITIES.map((p) => (
          <option key={p} value={p}>
            设为 {p}
          </option>
        ))}
      </select>

      <button
        type="button"
        className="bulk-btn"
        onClick={() => onBulkSetDueDate(formatIsoDate())}
      >
        设今日跟进
      </button>

      <button
        type="button"
        className="bulk-btn"
        onClick={() => onBulkSetDueDate(addDaysIsoDate(1))}
      >
        设明日跟进
      </button>

      <button type="button" className="bulk-btn danger" onClick={onBulkDelete}>
        删除
      </button>

      <button type="button" className="bulk-btn ghost" onClick={onClearSelection}>
        取消
      </button>
    </div>
  );
}

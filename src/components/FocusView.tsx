import { useState } from "react";
import { ChevronDown, ChevronRight, Plus, RotateCcw } from "lucide-react";
import { isDefaultFilter, isUnreadHot } from "../domain/filters.ts";
import type { FilterState, JobRecord } from "../domain/types.ts";
import { JobCard } from "./JobCard.tsx";

interface FocusViewProps {
  records: JobRecord[];
  totalCount: number;
  filter: FilterState;
  onOpenDetail: (id: string) => void;
  onAdvanceStage: (id: string) => void;
  onResetFilter: () => void;
  onOpenNewModal: () => void;
  onCopySuccess?: (company: string) => void;
}

export function FocusView({
  records,
  totalCount,
  filter,
  onOpenDetail,
  onAdvanceStage,
  onResetFilter,
  onOpenNewModal,
  onCopySuccess,
}: FocusViewProps) {
  const [p0ResumeOpen, setP0ResumeOpen] = useState(true);
  const [p0ResumeExpandedAll, setP0ResumeExpandedAll] = useState(false);
  const [readWaitingOpen, setReadWaitingOpen] = useState(false);
  const [todoExpandedAll, setTodoExpandedAll] = useState(false);

  const defaultFilterActive = isDefaultFilter(filter);
  const isSearching = filter.search.trim().length > 0;

  if (records.length === 0) {
    return (
      <section className="panel empty-state">
        <h3>{totalCount === 0 ? "还没有岗位记录" : "当前筛选条件下暂无匹配岗位"}</h3>
        <p>
          {totalCount === 0
            ? "点击右上角「+ 新增岗位」创建第一条求职档案，或通过「更多 → 导入 JSON」载入已有记录。"
            : "可以尝试清空关键字或重置筛选条件查看全部岗位。"}
        </p>
        {totalCount === 0 ? (
          <button type="button" className="btn btn-primary" onClick={onOpenNewModal}>
            <Plus size={15} />
            <span>新增岗位</span>
          </button>
        ) : (
          <button type="button" className="btn" onClick={onResetFilter}>
            <RotateCcw size={14} />
            <span>重置筛选</span>
          </button>
        )}
      </section>
    );
  }

  const bucketedIds = new Set<string>();

  const unreadHotRecords = records.filter((record) => {
    if (isUnreadHot(record)) {
      bucketedIds.add(record.id);
      return true;
    }
    return false;
  });

  const keyAdvanceRecords = records.filter((record) => {
    if (
      !bucketedIds.has(record.id) &&
      (record.stage === "interviewing" || record.stage === "action_now")
    ) {
      bucketedIds.add(record.id);
      return true;
    }
    return false;
  });

  const p0ResumeRecords = records.filter((record) => {
    if (
      !bucketedIds.has(record.id) &&
      record.stage === "resume_review" &&
      record.priority === "P0"
    ) {
      bucketedIds.add(record.id);
      return true;
    }
    return false;
  });

  const p0ReadWaitingRecords = records.filter((record) => {
    if (
      !bucketedIds.has(record.id) &&
      record.stage === "read_waiting" &&
      record.priority === "P0"
    ) {
      bucketedIds.add(record.id);
      return true;
    }
    return false;
  });

  const todoApplyRecords = records.filter((record) => {
    if (!bucketedIds.has(record.id) && record.stage === "todo_apply") {
      bucketedIds.add(record.id);
      return true;
    }
    return false;
  });

  const remainingRecords = records.filter((record) => !bucketedIds.has(record.id));

  const forceExpandResume =
    isSearching || filter.stage === "resume_review" || p0ResumeExpandedAll;
  const visibleP0Resume = forceExpandResume
    ? p0ResumeRecords
    : p0ResumeRecords.slice(0, 6);

  const effectiveReadWaitingOpen =
    isSearching || filter.stage === "read_waiting" ? true : readWaitingOpen;

  const forceExpandTodo =
    isSearching ||
    filter.backlogOnly ||
    filter.stage === "todo_apply" ||
    todoExpandedAll;
  const visibleTodo = forceExpandTodo ? todoApplyRecords : todoApplyRecords.slice(0, 8);

  const primaryCount =
    unreadHotRecords.length +
    keyAdvanceRecords.length +
    p0ResumeRecords.length +
    p0ReadWaitingRecords.length +
    todoApplyRecords.length;

  const showFallbackSection =
    remainingRecords.length > 0 && (!defaultFilterActive || primaryCount === 0);

  return (
    <div className="focus-view">
      {unreadHotRecords.length > 0 ? (
        <section className="focus-section">
          <div className="focus-section-header">
            <div className="focus-section-title-btn">
              <span className="pulse-dot" />
              <span>未读急回</span>
              <span className="focus-section-count hot tabular-nums">
                {unreadHotRecords.length}
              </span>
            </div>
          </div>
          <div className="cards-grid">
            {unreadHotRecords.map((record) => (
              <JobCard
                key={record.id}
                record={record}
                isHot
                onOpenDetail={onOpenDetail}
                onAdvanceStage={onAdvanceStage}
                onCopySuccess={onCopySuccess}
              />
            ))}
          </div>
        </section>
      ) : null}

      {keyAdvanceRecords.length > 0 ? (
        <section className="focus-section">
          <div className="focus-section-header">
            <div className="focus-section-title-btn">
              <span>重点待推进（面试推进 · 待我行动）</span>
              <span className="focus-section-count tabular-nums">
                {keyAdvanceRecords.length}
              </span>
            </div>
          </div>
          <div className="cards-grid">
            {keyAdvanceRecords.map((record) => (
              <JobCard
                key={record.id}
                record={record}
                onOpenDetail={onOpenDetail}
                onAdvanceStage={onAdvanceStage}
                onCopySuccess={onCopySuccess}
              />
            ))}
          </div>
        </section>
      ) : null}

      {p0ResumeRecords.length > 0 ? (
        <section className="focus-section">
          <div className="focus-section-header">
            <button
              type="button"
              className="focus-section-title-btn"
              onClick={() => setP0ResumeOpen((prev) => !prev)}
              aria-expanded={p0ResumeOpen}
            >
              {p0ResumeOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              <span>P0 已发简历盯防</span>
              <span className="focus-section-count tabular-nums">
                {p0ResumeRecords.length}
              </span>
            </button>

            {p0ResumeOpen && !isSearching && filter.stage !== "resume_review" && p0ResumeRecords.length > 6 ? (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setP0ResumeExpandedAll((prev) => !prev)}
              >
                {p0ResumeExpandedAll
                  ? "收起至前 6 家"
                  : `展开全部 (${p0ResumeRecords.length})`}
              </button>
            ) : null}
          </div>

          {p0ResumeOpen ? (
            <div className="cards-grid">
              {visibleP0Resume.map((record) => (
                <JobCard
                  key={record.id}
                  record={record}
                  onOpenDetail={onOpenDetail}
                  onAdvanceStage={onAdvanceStage}
                  onCopySuccess={onCopySuccess}
                />
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      {p0ReadWaitingRecords.length > 0 ? (
        <section className="focus-section">
          <div className="focus-section-header">
            <button
              type="button"
              className="focus-section-title-btn"
              onClick={() => setReadWaitingOpen((prev) => !prev)}
              aria-expanded={effectiveReadWaitingOpen}
            >
              {effectiveReadWaitingOpen ? (
                <ChevronDown size={16} />
              ) : (
                <ChevronRight size={16} />
              )}
              <span>P0 已读未回 · 48h 二触</span>
              <span className="focus-section-count tabular-nums">
                {p0ReadWaitingRecords.length}
              </span>
            </button>
          </div>

          {effectiveReadWaitingOpen ? (
            <div className="cards-grid">
              {p0ReadWaitingRecords.map((record) => (
                <JobCard
                  key={record.id}
                  record={record}
                  onOpenDetail={onOpenDetail}
                  onAdvanceStage={onAdvanceStage}
                  onCopySuccess={onCopySuccess}
                />
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      {todoApplyRecords.length > 0 ? (
        <section className="focus-section">
          <div className="focus-section-header">
            <div className="focus-section-title-btn">
              <span>待投递清单 · 精选优先</span>
              <span className="focus-section-count tabular-nums">
                {todoApplyRecords.length}
              </span>
            </div>

            {!isSearching &&
            !filter.backlogOnly &&
            filter.stage !== "todo_apply" &&
            todoApplyRecords.length > 8 ? (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setTodoExpandedAll((prev) => !prev)}
              >
                {todoExpandedAll
                  ? "仅看精选前 8 家"
                  : `展开全部 (${todoApplyRecords.length})`}
              </button>
            ) : null}
          </div>

          <div className="cards-grid">
            {visibleTodo.map((record) => (
              <JobCard
                key={record.id}
                record={record}
                onOpenDetail={onOpenDetail}
                onAdvanceStage={onAdvanceStage}
                onCopySuccess={onCopySuccess}
              />
            ))}
          </div>
        </section>
      ) : null}

      {showFallbackSection ? (
        <section className="focus-section">
          <div className="focus-section-header">
            <div className="focus-section-title-btn">
              <span>筛选结果</span>
              <span className="focus-section-count tabular-nums">
                {remainingRecords.length}
              </span>
            </div>
          </div>
          <div className="cards-grid">
            {remainingRecords.map((record) => (
              <JobCard
                key={record.id}
                record={record}
                onOpenDetail={onOpenDetail}
                onAdvanceStage={onAdvanceStage}
                onCopySuccess={onCopySuccess}
              />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

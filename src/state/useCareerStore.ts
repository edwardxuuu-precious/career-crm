import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  fetchWorkspaceData,
  resetWorkspaceData,
  saveWorkspaceData,
} from "../api/client.ts";
import {
  applyBulkDelete,
  applyBulkDueDateChange,
  applyBulkPriorityChange,
  applyBulkStageChange,
} from "../domain/bulk.ts";
import {
  DEFAULT_FILTER,
  filterRecords,
  getFilterOptions,
  sortRecords,
} from "../domain/filters.ts";
import { computeInsights } from "../domain/insights.ts";
import { isRottingOrDue, isUnreadHot } from "../domain/rotting.ts";
import { getSmartListPreset } from "../domain/smartLists.ts";
import { STAGE_MAP } from "../domain/stages.ts";
import type {
  DataFilePayload,
  DueDiligenceChecks,
  FilterState,
  JobRecord,
  KanbanScope,
  Priority,
  SmartListId,
  StageId,
  StorageMode,
  ViewMode,
  WorkspaceConfig,
} from "../domain/types.ts";
import {
  DEFAULT_WORKSPACE_CONFIG,
  formatNowStamp,
  isValidIsoDate,
  parseDataFilePayload,
} from "../domain/validation.ts";

export type ToastTone = "info" | "success" | "warning" | "error";

export type InboxTab = "urgent" | "filtered" | "backlog";

export interface ToastState {
  id: number;
  message: string;
  tone: ToastTone;
  canUndo: boolean;
}

interface UndoEntry {
  label: string;
  records: JobRecord[];
  config: WorkspaceConfig;
  activeRecordId: string | null;
}

export interface UpdateJobOptions {
  recordUndo?: boolean;
  undoLabel?: string;
  toastMessage?: string;
}

export interface NewJobInput {
  company: string;
  role: string;
  salary: string;
  salaryMin: number;
  district: string;
  address: string;
  stage: StageId;
  priority: Priority;
  fundingScale: string;
  recruiter: string;
  resumeVer: string;
  lastStatus: string;
  nextAction: string;
  nextDueDate: string;
  strategy: string;
  scriptLabel: string;
  script: string;
  url: string;
  tags: string[];
  jdSummary: string;
  pitchAngle: string;
  interviewDetails: string[];
  sourceType: string;
  batchTag: string;
  notes: string;
}

const INITIAL_PAYLOAD: DataFilePayload = {
  version: 1,
  config: { ...DEFAULT_WORKSPACE_CONFIG },
  records: [],
};

const INITIAL_INBOX_FILTER: FilterState = getSmartListPreset("inbox_priority").filter;

function generateRecordId(): string {
  return `job_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function useCareerStore() {
  const [payload, setPayload] = useState<DataFilePayload>(INITIAL_PAYLOAD);
  const [storageMode, setStorageMode] = useState<StorageMode>("local");
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [view, setViewState] = useState<ViewMode>("inbox");
  const [activeSmartList, setActiveSmartList] = useState<SmartListId | null>(
    "inbox_priority"
  );
  const [inboxTab, setInboxTab] = useState<InboxTab>("filtered");
  const [kanbanScope, setKanbanScopeState] = useState<KanbanScope>("active5");
  const [filter, setFilter] = useState<FilterState>(INITIAL_INBOX_FILTER);
  const [activeRecordId, setActiveRecordId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [battlePlanOpen, setBattlePlanOpen] = useState<boolean>(false);
  const [newModalOpen, setNewModalOpen] = useState<boolean>(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState<boolean>(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [undoEntry, setUndoEntry] = useState<UndoEntry | null>(null);

  const payloadRef = useRef<DataFilePayload>(INITIAL_PAYLOAD);
  const activeRecordIdRef = useRef<string | null>(null);
  const writeChainRef = useRef<Promise<void>>(Promise.resolve());
  const queuedWriteRef = useRef<DataFilePayload | null>(null);
  const writeInFlightRef = useRef<boolean>(false);
  const toastTimerRef = useRef<number | null>(null);
  const toastSeqRef = useRef<number>(1);
  const mutatedBeforeLoadRef = useRef<boolean>(false);

  useEffect(() => {
    activeRecordIdRef.current = activeRecordId;
  }, [activeRecordId]);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const notifyToast = useCallback(
    (message: string, tone: ToastTone = "info", canUndo = false) => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      const id = toastSeqRef.current++;
      setToast({ id, message, tone, canUndo });
      toastTimerRef.current = window.setTimeout(() => {
        setToast((current) => (current?.id === id ? null : current));
        toastTimerRef.current = null;
      }, 4500);
    },
    []
  );

  const enqueuePersist = useCallback((nextPayload: DataFilePayload) => {
    queuedWriteRef.current = nextPayload;
    if (writeInFlightRef.current) {
      return;
    }
    writeInFlightRef.current = true;
    setSaving(true);
    writeChainRef.current = writeChainRef.current
      .then(async () => {
        while (queuedWriteRef.current !== null) {
          const snapshot = queuedWriteRef.current;
          queuedWriteRef.current = null;
          try {
            const result = await saveWorkspaceData(snapshot);
            setStorageMode(result.mode);
            setSaveError(null);
          } catch (err) {
            const msg = err instanceof Error ? err.message : "保存失败，请检查本地服务";
            setSaveError(msg);
          }
        }
      })
      .finally(() => {
        writeInFlightRef.current = false;
        setSaving(false);
      });
  }, []);

  const commitPayloadUpdate = useCallback(
    (
      updater: (current: DataFilePayload) => DataFilePayload,
      options?: { undoLabel?: string; nextActiveId?: string | null }
    ) => {
      mutatedBeforeLoadRef.current = true;
      const prev = payloadRef.current;
      const next = updater(prev);
      if (options?.undoLabel) {
        setUndoEntry({
          label: options.undoLabel,
          records: prev.records,
          config: prev.config,
          activeRecordId: activeRecordIdRef.current,
        });
      }
      if (options && "nextActiveId" in options && options.nextActiveId !== undefined) {
        activeRecordIdRef.current = options.nextActiveId;
        setActiveRecordId(options.nextActiveId);
      }
      payloadRef.current = next;
      setPayload(next);
      enqueuePersist(next);
    },
    [enqueuePersist]
  );

  useEffect(() => {
    let cancelled = false;
    fetchWorkspaceData()
      .then((res) => {
        if (cancelled || mutatedBeforeLoadRef.current) return;
        payloadRef.current = res.payload;
        setPayload(res.payload);
        setStorageMode(res.mode);
        setSaveError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setSaveError(err instanceof Error ? err.message : "读取数据失败");
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setSelectedIds((prev) => {
      if (prev.size === 0) return prev;
      const existing = new Set(payload.records.map((r) => r.id));
      let changed = false;
      const next = new Set<string>();
      for (const id of prev) {
        if (existing.has(id)) {
          next.add(id);
        } else {
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [payload.records]);

  const setView = useCallback(
    (nextView: ViewMode) => {
      setViewState((prev) => {
        if (prev !== nextView && nextView !== "inbox") {
          activeRecordIdRef.current = null;
          setActiveRecordId(null);
        }
        return nextView;
      });
      if (nextView === "kanban" || nextView === "insights") {
        setActiveSmartList(null);
      }
      if (nextView === "kanban" && kanbanScope === "active5") {
        setFilter((prev) => {
          const nonActiveStage =
            prev.stage !== "all" && STAGE_MAP[prev.stage].group !== "active";
          if (!prev.backlogOnly && !prev.onlyArchive && !nonActiveStage) {
            return prev;
          }
          return {
            ...prev,
            backlogOnly: false,
            onlyArchive: false,
            stage: nonActiveStage ? "all" : prev.stage,
          };
        });
      }
    },
    [kanbanScope]
  );

  const applySmartList = useCallback((listId: SmartListId) => {
    const preset = getSmartListPreset(listId);
    setActiveSmartList(listId);
    setFilter(preset.filter);
    setInboxTab("filtered");
    setSelectedIds(new Set());
    setViewState((prev) => {
      if (prev !== preset.view && preset.view !== "inbox") {
        activeRecordIdRef.current = null;
        setActiveRecordId(null);
      }
      return preset.view;
    });
  }, []);

  const changeStage = useCallback(
    (id: string, nextStage: StageId) => {
      const target = payloadRef.current.records.find((r) => r.id === id);
      if (!target || target.stage === nextStage) return;

      const prevMeta = STAGE_MAP[target.stage];
      const nextMeta = STAGE_MAP[nextStage];
      const stamp = formatNowStamp();
      const statusText = `阶段更新：已转入「${nextMeta.label}」`;

      commitPayloadUpdate(
        (curr) => ({
          ...curr,
          records: curr.records.map((record) =>
            record.id === id
              ? {
                  ...record,
                  stage: nextStage,
                  lastTime: stamp,
                  lastStatus: statusText,
                  history: [
                    {
                      time: stamp,
                      event: `阶段流转：${prevMeta.label} → ${nextMeta.label}`,
                      prevTime: record.lastTime,
                      prevStatus: record.lastStatus,
                    },
                    ...record.history,
                  ],
                }
              : record
          ),
        }),
        { undoLabel: `撤销流转「${target.company}」` }
      );
      notifyToast(`已将「${target.company}」移至「${nextMeta.label}」`, "success", true);
    },
    [commitPayloadUpdate, notifyToast]
  );

  const advanceStage = useCallback(
    (id: string) => {
      const target = payloadRef.current.records.find((r) => r.id === id);
      if (!target) return;
      const meta = STAGE_MAP[target.stage];
      if (!meta.nextStage) return;
      changeStage(id, meta.nextStage);
    },
    [changeStage]
  );

  const updateRecord = useCallback(
    (id: string, patch: Partial<JobRecord>, options?: UpdateJobOptions) => {
      const target = payloadRef.current.records.find((r) => r.id === id);
      if (!target) return;

      const shouldRecordUndo = options?.recordUndo !== false;
      commitPayloadUpdate(
        (curr) => ({
          ...curr,
          records: curr.records.map((record) =>
            record.id === id ? { ...record, ...patch, id: record.id } : record
          ),
        }),
        shouldRecordUndo
          ? { undoLabel: options?.undoLabel ?? `撤销修改「${target.company}」` }
          : undefined
      );

      if (options?.toastMessage) {
        notifyToast(options.toastMessage, "success", shouldRecordUndo);
      }
    },
    [commitPayloadUpdate, notifyToast]
  );

  const createRecord = useCallback(
    (input: NewJobInput) => {
      const stamp = formatNowStamp();
      const newId = generateRecordId();
      const initialStatus =
        input.lastStatus.trim() || `已创建 · ${STAGE_MAP[input.stage].label}`;
      const trimmedDue = input.nextDueDate.trim();
      const newRecord: JobRecord = {
        id: newId,
        company: input.company.trim(),
        role: input.role.trim(),
        salary: input.salary.trim() || "面议",
        salaryMin: Number.isFinite(input.salaryMin) ? Math.max(0, input.salaryMin) : 0,
        district: input.district.trim() || "未填写",
        address: input.address.trim(),
        stage: input.stage,
        priority: input.priority,
        fundingScale: input.fundingScale.trim(),
        recruiter: input.recruiter.trim(),
        resumeVer: input.resumeVer.trim(),
        lastTime: stamp,
        lastStatus: initialStatus,
        history: [{ time: stamp, event: initialStatus }],
        nextAction: input.nextAction.trim() || undefined,
        nextDueDate: trimmedDue && isValidIsoDate(trimmedDue) ? trimmedDue : undefined,
        strategy: input.strategy.trim(),
        scriptLabel: input.scriptLabel.trim() || "首轮破冰话术",
        script: input.script.trim(),
        url: input.url.trim(),
        tags: input.tags,
        notes: input.notes.trim() || undefined,
        jdSummary: input.jdSummary.trim() || undefined,
        pitchAngle: input.pitchAngle.trim() || undefined,
        interviewDetails:
          input.interviewDetails.length > 0 ? input.interviewDetails : undefined,
        sourceType: input.sourceType.trim() || undefined,
        batchTag: input.batchTag.trim() || undefined,
      };

      commitPayloadUpdate(
        (curr) => ({
          ...curr,
          records: [newRecord, ...curr.records],
        }),
        {
          undoLabel: `撤销新增「${newRecord.company}」`,
          nextActiveId: newId,
        }
      );

      if (view === "inbox") {
        if (newRecord.stage === "todo_apply") {
          setInboxTab("backlog");
        } else if (STAGE_MAP[newRecord.stage].group === "archive") {
          setActiveSmartList(null);
          setFilter(DEFAULT_FILTER);
          setInboxTab("filtered");
        }
      }

      setNewModalOpen(false);
      notifyToast(`已新增岗位「${newRecord.company} · ${newRecord.role}」`, "success", true);
    },
    [commitPayloadUpdate, notifyToast, view]
  );

  const deleteRecord = useCallback(
    (id: string) => {
      const target = payloadRef.current.records.find((r) => r.id === id);
      if (!target) return;

      const nextActiveId =
        activeRecordIdRef.current === id ? null : activeRecordIdRef.current;
      commitPayloadUpdate(
        (curr) => ({
          ...curr,
          records: curr.records.filter((record) => record.id !== id),
        }),
        {
          undoLabel: `撤销删除「${target.company}」`,
          nextActiveId,
        }
      );
      notifyToast(`已删除「${target.company}」`, "warning", true);
    },
    [commitPayloadUpdate, notifyToast]
  );

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const selectMany = useCallback(
    (ids: readonly string[], mode: "set" | "add" | "remove" = "set") => {
      setSelectedIds((prev) => {
        if (mode === "set") {
          return new Set(ids);
        }
        const next = new Set(prev);
        for (const id of ids) {
          if (mode === "add") {
            next.add(id);
          } else {
            next.delete(id);
          }
        }
        return next;
      });
    },
    []
  );

  const clearSelection = useCallback(() => {
    setSelectedIds(new Set());
  }, []);

  const bulkChangeStage = useCallback(
    (ids: readonly string[] | ReadonlySet<string>, nextStage: StageId) => {
      const stamp = formatNowStamp();
      const result = applyBulkStageChange(
        payloadRef.current.records,
        ids,
        nextStage,
        stamp
      );
      if (result.changedCount === 0) return;

      commitPayloadUpdate(
        (curr) => ({
          ...curr,
          records: applyBulkStageChange(curr.records, ids, nextStage, stamp).records,
        }),
        { undoLabel: `撤销批量移动 ${result.changedCount} 家` }
      );
      setSelectedIds(new Set());
      notifyToast(
        `已将 ${result.changedCount} 家移至「${STAGE_MAP[nextStage].label}」`,
        "success",
        true
      );
    },
    [commitPayloadUpdate, notifyToast]
  );

  const bulkChangePriority = useCallback(
    (ids: readonly string[] | ReadonlySet<string>, priority: Priority) => {
      const result = applyBulkPriorityChange(payloadRef.current.records, ids, priority);
      if (result.changedCount === 0) return;

      commitPayloadUpdate(
        (curr) => ({
          ...curr,
          records: applyBulkPriorityChange(curr.records, ids, priority).records,
        }),
        { undoLabel: `撤销批量修改优先级 (${result.changedCount} 家)` }
      );
      setSelectedIds(new Set());
      notifyToast(
        `已将 ${result.changedCount} 家设为 ${priority}`,
        "success",
        true
      );
    },
    [commitPayloadUpdate, notifyToast]
  );

  const bulkSetDueDate = useCallback(
    (ids: readonly string[] | ReadonlySet<string>, nextDueDate?: string) => {
      const result = applyBulkDueDateChange(
        payloadRef.current.records,
        ids,
        nextDueDate
      );
      if (result.changedCount === 0) return;

      commitPayloadUpdate(
        (curr) => ({
          ...curr,
          records: applyBulkDueDateChange(curr.records, ids, nextDueDate).records,
        }),
        { undoLabel: `撤销批量设置跟进日 (${result.changedCount} 家)` }
      );
      setSelectedIds(new Set());
      notifyToast(
        nextDueDate
          ? `已为 ${result.changedCount} 家设定跟进日 ${nextDueDate}`
          : `已清除 ${result.changedCount} 家的跟进截止日`,
        "success",
        true
      );
    },
    [commitPayloadUpdate, notifyToast]
  );

  const bulkDelete = useCallback(
    (ids: readonly string[] | ReadonlySet<string>) => {
      const idSet = ids instanceof Set ? ids : new Set(ids);
      const result = applyBulkDelete(payloadRef.current.records, idSet);
      if (result.deletedCount === 0) return;

      const currentActive = activeRecordIdRef.current;
      const nextActiveId =
        currentActive && idSet.has(currentActive) ? null : currentActive;

      commitPayloadUpdate(
        (curr) => ({
          ...curr,
          records: applyBulkDelete(curr.records, idSet).records,
        }),
        {
          undoLabel: `撤销批量删除 ${result.deletedCount} 家`,
          nextActiveId,
        }
      );
      setSelectedIds(new Set());
      notifyToast(`已删除 ${result.deletedCount} 家岗位记录`, "warning", true);
    },
    [commitPayloadUpdate, notifyToast]
  );

  const addHistoryLog = useCallback(
    (id: string, eventText: string) => {
      const trimmed = eventText.trim();
      if (!trimmed) return;
      const target = payloadRef.current.records.find((r) => r.id === id);
      if (!target) return;

      const stamp = formatNowStamp();
      commitPayloadUpdate(
        (curr) => ({
          ...curr,
          records: curr.records.map((record) =>
            record.id === id
              ? {
                  ...record,
                  lastTime: stamp,
                  lastStatus: trimmed,
                  history: [
                    {
                      time: stamp,
                      event: trimmed,
                      prevTime: record.lastTime,
                      prevStatus: record.lastStatus,
                    },
                    ...record.history,
                  ],
                }
              : record
          ),
        }),
        { undoLabel: `撤销跟进记录「${target.company}」` }
      );
      notifyToast("已记录最新跟进动态", "success", true);
    },
    [commitPayloadUpdate, notifyToast]
  );

  const deleteHistoryLog = useCallback(
    (id: string, index: number) => {
      const target = payloadRef.current.records.find((r) => r.id === id);
      if (!target) return;
      const entry = target.history[index];
      if (!entry) return;

      const isLatest =
        index === 0 ||
        (entry.time === target.lastTime &&
          (entry.prevStatus !== undefined || entry.prevTime !== undefined));

      commitPayloadUpdate(
        (curr) => ({
          ...curr,
          records: curr.records.map((record) => {
            if (record.id !== id) return record;
            const nextHistory = record.history.filter((_, idx) => idx !== index);
            return {
              ...record,
              history: nextHistory,
              lastTime:
                isLatest && entry.prevTime !== undefined ? entry.prevTime : record.lastTime,
              lastStatus:
                isLatest && entry.prevStatus !== undefined
                  ? entry.prevStatus
                  : record.lastStatus,
            };
          }),
        }),
        { undoLabel: "撤销删除跟进记录" }
      );
      notifyToast("已删除该条跟进记录", "info", true);
    },
    [commitPayloadUpdate, notifyToast]
  );

  const toggleCheck = useCallback(
    (id: string, key: keyof DueDiligenceChecks) => {
      const target = payloadRef.current.records.find((r) => r.id === id);
      if (!target) return;
      const nextVal = !(target.checks?.[key] ?? false);

      commitPayloadUpdate((curr) => ({
        ...curr,
        records: curr.records.map((record) =>
          record.id === id
            ? {
                ...record,
                checks: {
                  ...record.checks,
                  [key]: nextVal,
                },
              }
            : record
        ),
      }));
    },
    [commitPayloadUpdate]
  );

  const importJsonPayload = useCallback(
    (rawUnknown: unknown) => {
      const parsed = parseDataFilePayload(rawUnknown);
      const currentActive = activeRecordIdRef.current;
      const keepActive =
        currentActive && parsed.records.some((r) => r.id === currentActive)
          ? currentActive
          : null;

      commitPayloadUpdate(() => parsed, {
        undoLabel: "撤销 JSON 导入",
        nextActiveId: keepActive,
      });
      setFilter(DEFAULT_FILTER);
      setActiveSmartList("all_records");
      setSelectedIds(new Set());
      notifyToast(`已导入 ${parsed.records.length} 条岗位记录`, "success", true);
    },
    [commitPayloadUpdate, notifyToast]
  );

  const resetToDemo = useCallback(async () => {
    mutatedBeforeLoadRef.current = true;
    queuedWriteRef.current = null;
    setSaving(true);
    try {
      await writeChainRef.current;
      const res = await resetWorkspaceData();
      payloadRef.current = res.payload;
      setPayload(res.payload);
      setStorageMode(res.mode);
      setSaveError(null);
      setUndoEntry(null);
      activeRecordIdRef.current = null;
      setActiveRecordId(null);
      setSelectedIds(new Set());
      setFilter(INITIAL_INBOX_FILTER);
      setActiveSmartList("inbox_priority");
      setInboxTab("filtered");
      setViewState("inbox");
      notifyToast("已恢复默认演示数据", "info", false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "恢复默认数据失败";
      setSaveError(msg);
      notifyToast(msg, "error", false);
    } finally {
      setSaving(false);
    }
  }, [notifyToast]);

  const undoLastAction = useCallback(() => {
    if (!undoEntry) return;
    const restored = undoEntry;
    setUndoEntry(null);
    activeRecordIdRef.current = restored.activeRecordId;
    setActiveRecordId(restored.activeRecordId);

    const nextPayload: DataFilePayload = {
      ...payloadRef.current,
      config: restored.config,
      records: restored.records,
    };
    payloadRef.current = nextPayload;
    setPayload(nextPayload);
    enqueuePersist(nextPayload);
    notifyToast(`已执行：${restored.label}`, "info", false);
  }, [enqueuePersist, notifyToast, undoEntry]);

  const updateFilter = useCallback((patch: Partial<FilterState>) => {
    setActiveSmartList(null);
    setInboxTab("filtered");
    setFilter((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetFilter = useCallback(() => {
    setActiveSmartList(null);
    setInboxTab("filtered");
    setFilter(DEFAULT_FILTER);
  }, []);

  const selectFunnelStage = useCallback((target: StageId | "active_all") => {
    setActiveSmartList(null);
    setInboxTab("filtered");
    if (target === "active_all") {
      setFilter((prev) => ({
        ...prev,
        stage: "all",
        onlyActive: true,
        backlogOnly: false,
        onlyArchive: false,
      }));
      return;
    }
    setFilter((prev) => ({
      ...prev,
      stage: target,
      onlyActive: false,
      backlogOnly: false,
      onlyArchive: false,
    }));
  }, []);

  const setKanbanScope = useCallback((scope: KanbanScope) => {
    setKanbanScopeState(scope);
    setActiveSmartList(null);
    setFilter((prev) => {
      if (scope === "active5") {
        const stageConflict =
          prev.stage !== "all" && STAGE_MAP[prev.stage].group !== "active";
        return {
          ...prev,
          backlogOnly: false,
          onlyArchive: false,
          stage: stageConflict ? "all" : prev.stage,
        };
      }
      if (scope === "with_backlog6") {
        const stageConflict =
          prev.stage !== "all" && STAGE_MAP[prev.stage].group === "archive";
        return {
          ...prev,
          onlyActive: false,
          onlyArchive: false,
          stage: stageConflict ? "all" : prev.stage,
        };
      }
      return {
        ...prev,
        onlyActive: false,
        backlogOnly: false,
        onlyArchive: false,
      };
    });
  }, []);

  const filteredRecords = useMemo(
    () => filterRecords(payload.records, filter),
    [payload.records, filter]
  );

  const inboxQueueRecords = useMemo(() => {
    if (inboxTab === "filtered") {
      return filteredRecords;
    }
    const query = filter.search.trim().toLowerCase();
    const matchesQuery = (r: JobRecord) => {
      if (!query) return true;
      return (
        r.company.toLowerCase().includes(query) ||
        r.role.toLowerCase().includes(query) ||
        r.lastStatus.toLowerCase().includes(query) ||
        (r.nextAction?.toLowerCase().includes(query) ?? false) ||
        r.tags.some((t) => t.toLowerCase().includes(query))
      );
    };

    if (inboxTab === "urgent") {
      const urgent = payload.records.filter(
        (r) =>
          matchesQuery(r) &&
          STAGE_MAP[r.stage].group !== "archive" &&
          (isUnreadHot(r) ||
            isRottingOrDue(r) ||
            r.stage === "interviewing" ||
            r.stage === "action_now" ||
            (r.stage === "resume_review" && r.priority === "P0"))
      );
      return sortRecords(urgent, "urgency", "desc");
    }

    const backlog = payload.records.filter(
      (r) => matchesQuery(r) && r.stage === "todo_apply"
    );
    return sortRecords(backlog, "priority", "asc");
  }, [filteredRecords, filter.search, inboxTab, payload.records]);

  useEffect(() => {
    if (loading || view !== "inbox") return;
    if (inboxQueueRecords.length === 0) {
      if (activeRecordId !== null) {
        setActiveRecordId(null);
      }
      return;
    }
    const stillVisible =
      activeRecordId !== null &&
      inboxQueueRecords.some((r) => r.id === activeRecordId);
    if (!stillVisible) {
      const first = inboxQueueRecords[0];
      if (first) {
        setActiveRecordId(first.id);
      }
    }
  }, [activeRecordId, inboxQueueRecords, loading, view]);

  const filterOptions = useMemo(() => getFilterOptions(payload.records), [payload.records]);
  const insights = useMemo(() => computeInsights(payload.records), [payload.records]);

  const smartListCounts = useMemo<Record<SmartListId, number>>(() => {
    let p0Resume = 0;
    let salary30Plus = 0;
    for (const r of payload.records) {
      if (r.stage === "resume_review" && r.priority === "P0") p0Resume += 1;
      if (r.salaryMin >= 30) salary30Plus += 1;
    }
    return {
      all_records: insights.totalCount,
      inbox_priority: insights.activeCount,
      unread_hot: insights.unreadHotCount,
      rotting: insights.rottingCount,
      interviewing: insights.interviewingCount,
      action_now: insights.actionNowCount,
      p0_resume: p0Resume,
      todo_apply: insights.backlogCount,
      salary_30plus: salary30Plus,
      archive: insights.archiveCount,
    };
  }, [insights, payload.records]);

  const activeRecord = useMemo(
    () => payload.records.find((r) => r.id === activeRecordId) ?? null,
    [payload.records, activeRecordId]
  );

  const navList = view === "inbox" ? inboxQueueRecords : filteredRecords;

  const activeIndexInFiltered = useMemo(() => {
    if (!activeRecordId) return -1;
    return navList.findIndex((r) => r.id === activeRecordId);
  }, [navList, activeRecordId]);

  const navigateRecord = useCallback(
    (direction: "prev" | "next") => {
      if (navList.length === 0) return;
      const currentIdx = navList.findIndex((r) => r.id === activeRecordIdRef.current);
      if (currentIdx === -1) {
        const first = navList[0];
        if (first) setActiveRecordId(first.id);
        return;
      }
      const nextIdx =
        direction === "prev"
          ? Math.max(0, currentIdx - 1)
          : Math.min(navList.length - 1, currentIdx + 1);
      const target = navList[nextIdx];
      if (target) {
        setActiveRecordId(target.id);
      }
    },
    [navList]
  );

  const advanceAndNext = useCallback(
    (id: string) => {
      const target = payloadRef.current.records.find((r) => r.id === id);
      if (!target) return;
      const meta = STAGE_MAP[target.stage];
      if (!meta.nextStage) return;

      const queue = view === "inbox" ? inboxQueueRecords : filteredRecords;
      const currentIdx = queue.findIndex((r) => r.id === id);
      const nextCandidate =
        currentIdx >= 0
          ? queue[currentIdx + 1]?.id ?? queue[currentIdx - 1]?.id ?? null
          : null;

      changeStage(id, meta.nextStage);
      if (nextCandidate && nextCandidate !== id) {
        activeRecordIdRef.current = nextCandidate;
        setActiveRecordId(nextCandidate);
      }
    },
    [changeStage, filteredRecords, inboxQueueRecords, view]
  );

  const jumpToRecord = useCallback(
    (id: string) => {
      const target = payloadRef.current.records.find((r) => r.id === id);
      if (!target) return;

      const targetView: ViewMode = view === "insights" ? "inbox" : view;
      if (targetView !== view) {
        setViewState(targetView);
      }

      if (targetView === "inbox") {
        const alreadyVisible = inboxQueueRecords.some((r) => r.id === id);
        if (!alreadyVisible) {
          setActiveSmartList(null);
          setInboxTab("filtered");
          setFilter(DEFAULT_FILTER);
        }
      } else {
        const alreadyVisible = filteredRecords.some((r) => r.id === id);
        if (!alreadyVisible) {
          setActiveSmartList(null);
          setFilter(DEFAULT_FILTER);
        }
        if (targetView === "kanban") {
          const group = STAGE_MAP[target.stage].group;
          if (group === "archive") {
            setKanbanScopeState("all9");
          } else if (group === "backlog" && kanbanScope === "active5") {
            setKanbanScopeState("with_backlog6");
          }
        }
      }

      activeRecordIdRef.current = id;
      setActiveRecordId(id);
      setCommandPaletteOpen(false);
    },
    [filteredRecords, inboxQueueRecords, kanbanScope, view]
  );

  return {
    payload,
    config: payload.config,
    records: payload.records,
    filteredRecords,
    inboxQueueRecords,
    filterOptions,
    insights,
    smartListCounts,
    storageMode,
    loading,
    saving,
    saveError,
    view,
    setView,
    activeSmartList,
    applySmartList,
    inboxTab,
    setInboxTab,
    kanbanScope,
    setKanbanScope,
    filter,
    setFilter,
    updateFilter,
    resetFilter,
    selectFunnelStage,
    activeRecordId,
    setActiveRecordId,
    activeRecord,
    activeIndexInFiltered,
    navListLength: navList.length,
    navigateDrawer: navigateRecord,
    navigateRecord,
    advanceAndNext,
    jumpToRecord,
    selectedIds,
    toggleSelect,
    selectMany,
    clearSelection,
    bulkChangeStage,
    bulkChangePriority,
    bulkSetDueDate,
    bulkDelete,
    battlePlanOpen,
    setBattlePlanOpen,
    newModalOpen,
    setNewModalOpen,
    commandPaletteOpen,
    setCommandPaletteOpen,
    toast,
    dismissToast,
    notifyToast,
    canUndo: undoEntry !== null,
    advanceStage,
    changeStage,
    updateRecord,
    createRecord,
    deleteRecord,
    addHistoryLog,
    deleteHistoryLog,
    toggleCheck,
    importJsonPayload,
    resetToDemo,
    undoLastAction,
  };
}

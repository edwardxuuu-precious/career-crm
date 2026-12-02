import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  fetchWorkspaceData,
  resetWorkspaceData,
  saveWorkspaceData,
} from "../api/client.ts";
import {
  DEFAULT_FILTER,
  filterRecords,
  getFilterOptions,
  sortRecords,
} from "../domain/filters.ts";
import { computeInsights } from "../domain/insights.ts";
import { STAGE_MAP } from "../domain/stages.ts";
import type {
  DataFilePayload,
  DueDiligenceChecks,
  FilterState,
  JobRecord,
  KanbanScope,
  Priority,
  StageId,
  StorageMode,
  ViewMode,
  WorkspaceConfig,
} from "../domain/types.ts";
import {
  DEFAULT_WORKSPACE_CONFIG,
  formatNowStamp,
  parseDataFilePayload,
} from "../domain/validation.ts";

export type ToastTone = "info" | "success" | "warning" | "error";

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

function generateRecordId(): string {
  return `job_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function useCareerStore() {
  const [payload, setPayload] = useState<DataFilePayload>(INITIAL_PAYLOAD);
  const [storageMode, setStorageMode] = useState<StorageMode>("local");
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [view, setView] = useState<ViewMode>("focus");
  const [kanbanScope, setKanbanScopeState] = useState<KanbanScope>("active5");
  const [filter, setFilter] = useState<FilterState>(DEFAULT_FILTER);
  const [activeRecordId, setActiveRecordId] = useState<string | null>(null);
  const [battlePlanOpen, setBattlePlanOpen] = useState<boolean>(false);
  const [newModalOpen, setNewModalOpen] = useState<boolean>(false);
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
      const initialStatus = input.lastStatus.trim() || `已创建 · ${STAGE_MAP[input.stage].label}`;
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
      setNewModalOpen(false);
      notifyToast(`已新增岗位「${newRecord.company} · ${newRecord.role}」`, "success", true);
    },
    [commitPayloadUpdate, notifyToast]
  );

  const deleteRecord = useCallback(
    (id: string) => {
      const target = payloadRef.current.records.find((r) => r.id === id);
      if (!target) return;

      const nextActiveId = activeRecordIdRef.current === id ? null : activeRecordIdRef.current;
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
      setFilter(DEFAULT_FILTER);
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
    setFilter((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetFilter = useCallback(() => {
    setFilter(DEFAULT_FILTER);
  }, []);

  const selectFunnelStage = useCallback((target: StageId | "active_all") => {
    if (target === "active_all") {
      setFilter((prev) => ({
        ...prev,
        stage: "all",
        onlyActive: true,
        backlogOnly: false,
      }));
      return;
    }
    setFilter((prev) => ({
      ...prev,
      stage: target,
      onlyActive: false,
      backlogOnly: false,
    }));
  }, []);

  const setKanbanScope = useCallback((scope: KanbanScope) => {
    setKanbanScopeState(scope);
    setFilter((prev) => {
      if (scope === "active5") {
        const stageConflict =
          prev.stage !== "all" && STAGE_MAP[prev.stage].group !== "active";
        return {
          ...prev,
          backlogOnly: false,
          stage: stageConflict ? "all" : prev.stage,
        };
      }
      if (scope === "with_backlog6") {
        const stageConflict =
          prev.stage !== "all" && STAGE_MAP[prev.stage].group === "archive";
        return {
          ...prev,
          onlyActive: false,
          stage: stageConflict ? "all" : prev.stage,
        };
      }
      return {
        ...prev,
        onlyActive: false,
        backlogOnly: false,
      };
    });
  }, []);

  const filteredRecords = useMemo(() => {
    const matched = filterRecords(payload.records, filter);
    return sortRecords(matched, filter.sortBy, filter.sortDir);
  }, [payload.records, filter]);

  const filterOptions = useMemo(() => getFilterOptions(payload.records), [payload.records]);
  const insights = useMemo(() => computeInsights(payload.records), [payload.records]);

  const activeRecord = useMemo(
    () => payload.records.find((r) => r.id === activeRecordId) ?? null,
    [payload.records, activeRecordId]
  );

  const activeIndexInFiltered = useMemo(() => {
    if (!activeRecordId) return -1;
    return filteredRecords.findIndex((r) => r.id === activeRecordId);
  }, [filteredRecords, activeRecordId]);

  const navigateDrawer = useCallback(
    (direction: "prev" | "next") => {
      if (filteredRecords.length === 0) return;
      const currentIdx = filteredRecords.findIndex((r) => r.id === activeRecordIdRef.current);
      if (currentIdx === -1) {
        const first = filteredRecords[0];
        if (first) setActiveRecordId(first.id);
        return;
      }
      const nextIdx =
        direction === "prev"
          ? Math.max(0, currentIdx - 1)
          : Math.min(filteredRecords.length - 1, currentIdx + 1);
      const target = filteredRecords[nextIdx];
      if (target) {
        setActiveRecordId(target.id);
      }
    },
    [filteredRecords]
  );

  return {
    payload,
    config: payload.config,
    records: payload.records,
    filteredRecords,
    filterOptions,
    insights,
    storageMode,
    loading,
    saving,
    saveError,
    view,
    setView,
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
    navigateDrawer,
    battlePlanOpen,
    setBattlePlanOpen,
    newModalOpen,
    setNewModalOpen,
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

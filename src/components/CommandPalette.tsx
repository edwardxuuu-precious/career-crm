import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import {
  BarChart3,
  BookOpen,
  FileJson,
  FileSpreadsheet,
  Flame,
  Inbox,
  Kanban,
  Plus,
  Search,
  Table2,
  TimerReset,
} from "lucide-react";
import { getCompanyAvatar } from "../domain/avatar.ts";
import { recordsToCsv } from "../domain/csv.ts";
import { getUrgencyScore } from "../domain/rotting.ts";
import { STAGE_MAP } from "../domain/stages.ts";
import type {
  DataFilePayload,
  JobRecord,
  SmartListId,
  ViewMode,
} from "../domain/types.ts";
import { downloadTextFile, getExportFilename } from "./uiHelpers.ts";

interface CommandPaletteProps {
  open: boolean;
  records: readonly JobRecord[];
  payload: DataFilePayload;
  onClose: () => void;
  onJumpToRecord: (id: string) => void;
  onSelectView: (view: ViewMode) => void;
  onApplySmartList: (listId: SmartListId) => void;
  onOpenNewModal: () => void;
  onOpenBattlePlan: () => void;
}

interface PaletteItem {
  id: string;
  group: "records" | "actions";
  title: string;
  subtitle: string;
  badge?: string;
  dotColor?: string;
  avatar?: { initials: string; bg: string; fg: string };
  icon?: typeof Plus;
  execute: () => void;
}

export function CommandPalette({
  open,
  records,
  payload,
  onClose,
  onJumpToRecord,
  onSelectView,
  onApplySmartList,
  onOpenNewModal,
  onOpenBattlePlan,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  const actions = useMemo<PaletteItem[]>(() => {
    return [
      {
        id: "act:new",
        group: "actions",
        title: "新增机会",
        subtitle: "创建一条新的公司与岗位档案",
        icon: Plus,
        execute: () => {
          onClose();
          onOpenNewModal();
        },
      },
      {
        id: "act:inbox",
        group: "actions",
        title: "切换到今日收件箱",
        subtitle: "三栏作战台 · 按紧急度处理",
        icon: Inbox,
        execute: () => {
          onClose();
          onSelectView("inbox");
        },
      },
      {
        id: "act:table",
        group: "actions",
        title: "切换到全部机会列表",
        subtitle: "高密度表格 · 支持批量编辑",
        icon: Table2,
        execute: () => {
          onClose();
          onSelectView("table");
        },
      },
      {
        id: "act:kanban",
        group: "actions",
        title: "切换到管道看板",
        subtitle: "拖拽卡片跨列流转阶段",
        icon: Kanban,
        execute: () => {
          onClose();
          onSelectView("kanban");
        },
      },
      {
        id: "act:insights",
        group: "actions",
        title: "切换到漏斗分析",
        subtitle: "KPI、阶段转化与薪资分布",
        icon: BarChart3,
        execute: () => {
          onClose();
          onSelectView("insights");
        },
      },
      {
        id: "act:unread",
        group: "actions",
        title: "筛选：未读急回",
        subtitle: "直达对方发来新消息的机会",
        icon: Flame,
        execute: () => {
          onClose();
          onApplySmartList("unread_hot");
        },
      },
      {
        id: "act:rotting",
        group: "actions",
        title: "筛选：停滞预警 / 到期",
        subtitle: "处理超期未推进或今日到期的机会",
        icon: TimerReset,
        execute: () => {
          onClose();
          onApplySmartList("rotting");
        },
      },
      {
        id: "act:battle",
        group: "actions",
        title: "打开作战手册",
        subtitle: "查看核心卖点、推进节奏与四维核验",
        icon: BookOpen,
        execute: () => {
          onClose();
          onOpenBattlePlan();
        },
      },
      {
        id: "act:json",
        group: "actions",
        title: "导出 JSON 备份",
        subtitle: `导出全部 ${records.length} 条档案为 JSON`,
        icon: FileJson,
        execute: () => {
          onClose();
          downloadTextFile(
            getExportFilename("json"),
            JSON.stringify(payload, null, 2),
            "application/json;charset=utf-8"
          );
        },
      },
      {
        id: "act:csv",
        group: "actions",
        title: "导出 CSV 表格",
        subtitle: "包含下一步动作与跟进截止日",
        icon: FileSpreadsheet,
        execute: () => {
          onClose();
          downloadTextFile(
            getExportFilename("csv"),
            `\uFEFF${recordsToCsv(payload.records)}`,
            "text/csv;charset=utf-8"
          );
        },
      },
    ];
  }, [
    onApplySmartList,
    onClose,
    onOpenBattlePlan,
    onOpenNewModal,
    onSelectView,
    payload,
    records.length,
  ]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();

    const matchedRecords = (
      q
        ? records.filter((r) => {
            const hay = [
              r.company,
              r.role,
              r.district,
              r.recruiter,
              r.batchTag,
              r.nextAction,
              ...r.tags,
            ]
              .filter(Boolean)
              .join(" ")
              .toLowerCase();
            return hay.includes(q);
          })
        : [...records].sort((a, b) => getUrgencyScore(b) - getUrgencyScore(a))
    )
      .slice(0, q ? 8 : 5)
      .map((record): PaletteItem => {
        const meta = STAGE_MAP[record.stage];
        return {
          id: `rec:${record.id}`,
          group: "records",
          title: record.company,
          subtitle: `${record.role} · ${meta.label}`,
          badge: `${record.salary} · ${record.priority}`,
          dotColor: meta.color,
          avatar: getCompanyAvatar(record.company),
          execute: () => onJumpToRecord(record.id),
        };
      });

    const matchedActions = q
      ? actions.filter(
          (a) =>
            a.title.toLowerCase().includes(q) || a.subtitle.toLowerCase().includes(q)
        )
      : actions;

    return [...matchedRecords, ...matchedActions];
  }, [actions, onJumpToRecord, query, records]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    itemRefs.current[activeIndex]?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  if (!open) return null;

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (items.length > 0) {
        setActiveIndex((prev) => (prev + 1) % items.length);
      }
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (items.length > 0) {
        setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
      }
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      items[activeIndex]?.execute();
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
  };

  const recordItems = items.filter((item) => item.group === "records");
  const actionItems = items.filter((item) => item.group === "actions");

  const renderItem = (item: PaletteItem, flatIndex: number) => {
    const active = flatIndex === activeIndex;
    const Icon = item.icon;
    return (
      <button
        key={item.id}
        ref={(el) => {
          itemRefs.current[flatIndex] = el;
        }}
        type="button"
        className={`palette-item ${active ? "active" : ""}`}
        onMouseEnter={() => setActiveIndex(flatIndex)}
        onClick={item.execute}
      >
        <div className="palette-item-left">
          {item.avatar ? (
            <span
              className="company-avatar sm"
              style={{ backgroundColor: item.avatar.bg, color: item.avatar.fg }}
              aria-hidden="true"
            >
              {item.avatar.initials}
            </span>
          ) : Icon ? (
            <span
              className="company-avatar sm"
              style={{ backgroundColor: "var(--bg-subtle)", color: "var(--text-secondary)" }}
            >
              <Icon size={12} />
            </span>
          ) : null}
          <div className="palette-item-main">
            <span className="palette-item-title">{item.title}</span>
            <span className="palette-item-sub">{item.subtitle}</span>
          </div>
        </div>
        <div className="palette-item-right">
          {item.dotColor ? (
            <span className="stage-dot" style={{ backgroundColor: item.dotColor }} />
          ) : null}
          {item.badge ? <span className="tabular-nums">{item.badge}</span> : null}
        </div>
      </button>
    );
  };

  let cursor = 0;

  return (
    <div
      className="palette-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="命令面板"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="palette-card">
        <div className="palette-search-row">
          <Search size={16} style={{ color: "var(--text-muted)", flexShrink: 0 }} />
          <input
            ref={inputRef}
            type="text"
            className="palette-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={`搜索 ${records.length} 家公司、岗位、标签，或输入操作命令…`}
            aria-label="搜索公司或操作命令"
          />
          <kbd className="kbd-hint">ESC</kbd>
        </div>

        <div className="palette-list">
          {items.length === 0 ? (
            <div className="palette-empty">未找到匹配的公司或命令</div>
          ) : (
            <>
              {recordItems.length > 0 ? (
                <>
                  <div className="palette-group-label">
                    {query.trim() ? "匹配公司" : "高优机会直达"}
                  </div>
                  {recordItems.map((item) => {
                    const idx = cursor++;
                    return renderItem(item, idx);
                  })}
                </>
              ) : null}

              {actionItems.length > 0 ? (
                <>
                  <div className="palette-group-label">快捷操作</div>
                  {actionItems.map((item) => {
                    const idx = cursor++;
                    return renderItem(item, idx);
                  })}
                </>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

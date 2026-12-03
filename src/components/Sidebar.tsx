import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import {
  BarChart3,
  BookOpen,
  ChevronUp,
  Database,
  FileJson,
  FileSpreadsheet,
  Inbox,
  Kanban,
  Plus,
  RotateCcw,
  Search,
  Table2,
  Upload,
} from "lucide-react";
import { recordsToCsv } from "../domain/csv.ts";
import { SMART_LISTS } from "../domain/smartLists.ts";
import type {
  DataFilePayload,
  SmartListId,
  StorageMode,
  ViewMode,
  WorkspaceConfig,
} from "../domain/types.ts";
import { downloadTextFile, getExportFilename } from "./uiHelpers.ts";

interface SidebarProps {
  config: WorkspaceConfig;
  payload: DataFilePayload;
  storageMode: StorageMode;
  view: ViewMode;
  activeSmartList: SmartListId | null;
  smartListCounts: Record<SmartListId, number>;
  urgentCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectView: (view: ViewMode) => void;
  onApplySmartList: (listId: SmartListId) => void;
  onOpenCommandPalette: () => void;
  onOpenNewModal: () => void;
  onOpenBattlePlan: () => void;
  onImportJson: (raw: unknown) => void;
  onResetToDemo: () => Promise<void>;
  onNotifyError: (message: string) => void;
}

const STORAGE_LABELS: Record<StorageMode, string> = {
  local: "本地私密库已同步",
  demo: "演示模式 · 编辑后自动写入本地",
  browser: "浏览器离线缓存",
};

const SIDEBAR_SMART_LIST_IDS: readonly SmartListId[] = [
  "unread_hot",
  "rotting",
  "interviewing",
  "action_now",
  "p0_resume",
  "todo_apply",
  "salary_30plus",
  "archive",
];

export function Sidebar({
  config,
  payload,
  storageMode,
  view,
  activeSmartList,
  smartListCounts,
  urgentCount,
  mobileOpen,
  onCloseMobile,
  onSelectView,
  onApplySmartList,
  onOpenCommandPalette,
  onOpenNewModal,
  onOpenBattlePlan,
  onImportJson,
  onResetToDemo,
  onNotifyError,
}: SidebarProps) {
  const [dataMenuOpen, setDataMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!dataMenuOpen) return;
    const handleMouseDown = (event: MouseEvent) => {
      if (
        menuRef.current &&
        event.target instanceof Node &&
        !menuRef.current.contains(event.target)
      ) {
        setDataMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDataMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [dataMenuOpen]);

  const handleExportJson = () => {
    setDataMenuOpen(false);
    downloadTextFile(
      getExportFilename("json"),
      JSON.stringify(payload, null, 2),
      "application/json;charset=utf-8"
    );
  };

  const handleExportCsv = () => {
    setDataMenuOpen(false);
    const csv = `\uFEFF${recordsToCsv(payload.records)}`;
    downloadTextFile(
      getExportFilename("csv"),
      csv,
      "text/csv;charset=utf-8"
    );
  };

  const handleImportClick = () => {
    setDataMenuOpen(false);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      onImportJson(parsed);
      onCloseMobile();
    } catch (err) {
      onNotifyError(
        err instanceof Error ? `导入失败：${err.message}` : "导入失败：JSON 格式无效"
      );
    }
  };

  const handleReset = () => {
    setDataMenuOpen(false);
    if (window.confirm("确认清空本地改动并恢复默认演示数据吗？")) {
      void onResetToDemo();
      onCloseMobile();
    }
  };

  const smartListItems = SIDEBAR_SMART_LIST_IDS.map((id) =>
    SMART_LISTS.find((preset) => preset.id === id)
  ).filter((item): item is NonNullable<typeof item> => item !== undefined);

  return (
    <>
      {mobileOpen ? (
        <div
          className="sidebar-mobile-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      ) : null}

      <aside
        className={`crm-sidebar ${mobileOpen ? "mobile-open" : ""}`}
        aria-label="主导航栏"
      >
        <div className="sidebar-top">
          <div className="sidebar-brand-row">
            <div className="sidebar-brand">
              <div className="brand-mark" aria-hidden="true">
                CM
              </div>
              <h1 className="brand-title">{config.appTitle}</h1>
            </div>
            <span
              className={`storage-dot ${storageMode}`}
              title={STORAGE_LABELS[storageMode]}
              aria-label={STORAGE_LABELS[storageMode]}
            />
          </div>

          <button
            type="button"
            className="sidebar-cmd-btn"
            onClick={() => {
              onOpenCommandPalette();
              onCloseMobile();
            }}
          >
            <span className="sidebar-cmd-left">
              <Search size={13} />
              <span>快速跳转…</span>
            </span>
            <kbd className="kbd-hint">⌘K</kbd>
          </button>

          <button
            type="button"
            className="btn btn-ink sidebar-new-btn"
            onClick={() => {
              onOpenNewModal();
              onCloseMobile();
            }}
          >
            <Plus size={14} />
            <span>新增机会</span>
          </button>
        </div>

        <div className="sidebar-scroll">
          <div className="sidebar-section">
            <span className="sidebar-section-label">工作台</span>

            <button
              type="button"
              className={`sidebar-nav-item ${
                view === "inbox" &&
                (activeSmartList === "inbox_priority" || activeSmartList === null)
                  ? "active"
                  : ""
              }`}
              onClick={() => {
                onApplySmartList("inbox_priority");
                onCloseMobile();
              }}
            >
              <span className="sidebar-nav-left">
                <Inbox size={14} />
                <span className="sidebar-nav-label">今日收件箱</span>
              </span>
              <span className="sidebar-count tabular-nums">{urgentCount}</span>
            </button>

            <button
              type="button"
              className={`sidebar-nav-item ${
                view === "table" &&
                (activeSmartList === "all_records" || activeSmartList === null)
                  ? "active"
                  : ""
              }`}
              onClick={() => {
                onApplySmartList("all_records");
                onCloseMobile();
              }}
            >
              <span className="sidebar-nav-left">
                <Table2 size={14} />
                <span className="sidebar-nav-label">全部机会</span>
              </span>
              <span className="sidebar-count tabular-nums">
                {payload.records.length}
              </span>
            </button>

            <button
              type="button"
              className={`sidebar-nav-item ${view === "kanban" ? "active" : ""}`}
              onClick={() => {
                onSelectView("kanban");
                onCloseMobile();
              }}
            >
              <span className="sidebar-nav-left">
                <Kanban size={14} />
                <span className="sidebar-nav-label">管道看板</span>
              </span>
            </button>

            <button
              type="button"
              className={`sidebar-nav-item ${view === "insights" ? "active" : ""}`}
              onClick={() => {
                onSelectView("insights");
                onCloseMobile();
              }}
            >
              <span className="sidebar-nav-left">
                <BarChart3 size={14} />
                <span className="sidebar-nav-label">漏斗分析</span>
              </span>
            </button>
          </div>

          <div className="sidebar-section">
            <span className="sidebar-section-label">智能视图</span>
            {smartListItems.map((item) => {
              const active = activeSmartList === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`sidebar-nav-item ${active ? "active" : ""}`}
                  onClick={() => {
                    onApplySmartList(item.id);
                    onCloseMobile();
                  }}
                >
                  <span className="sidebar-nav-left">
                    <span
                      className="stage-dot"
                      style={{ backgroundColor: item.dotColor }}
                      aria-hidden="true"
                    />
                    <span className="sidebar-nav-label">{item.label}</span>
                  </span>
                  <span className="sidebar-count tabular-nums">
                    {smartListCounts[item.id]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="sidebar-footer" ref={menuRef}>
          <button
            type="button"
            className="sidebar-nav-item"
            onClick={() => {
              onOpenBattlePlan();
              onCloseMobile();
            }}
          >
            <span className="sidebar-nav-left">
              <BookOpen size={14} />
              <span className="sidebar-nav-label">作战手册</span>
            </span>
          </button>

          <button
            type="button"
            className="sidebar-nav-item"
            onClick={() => setDataMenuOpen((prev) => !prev)}
            aria-expanded={dataMenuOpen}
            aria-haspopup="menu"
          >
            <span className="sidebar-nav-left">
              <Database size={14} />
              <span className="sidebar-nav-label">数据管理</span>
            </span>
            <ChevronUp size={13} />
          </button>

          {dataMenuOpen ? (
            <div className="sidebar-menu-dropdown" role="menu">
              <button
                type="button"
                className="menu-item"
                role="menuitem"
                onClick={handleExportJson}
              >
                <FileJson size={14} />
                <span>导出 JSON</span>
              </button>
              <button
                type="button"
                className="menu-item"
                role="menuitem"
                onClick={handleExportCsv}
              >
                <FileSpreadsheet size={14} />
                <span>导出 CSV</span>
              </button>
              <button
                type="button"
                className="menu-item"
                role="menuitem"
                onClick={handleImportClick}
              >
                <Upload size={14} />
                <span>导入 JSON</span>
              </button>
              <div className="menu-divider" />
              <button
                type="button"
                className="menu-item danger"
                role="menuitem"
                onClick={handleReset}
              >
                <RotateCcw size={14} />
                <span>恢复演示库</span>
              </button>
            </div>
          ) : null}

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: "none" }}
            onChange={handleFileChange}
          />
        </div>
      </aside>
    </>
  );
}

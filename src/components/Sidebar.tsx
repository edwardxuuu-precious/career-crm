import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import {
  Archive,
  BarChart3,
  BookOpen,
  ChevronUp,
  Clock,
  Command,
  Database,
  FileJson,
  FileSpreadsheet,
  Inbox,
  Kanban,
  Mail,
  Plus,
  RotateCcw,
  Send,
  Table2,
  TrendingUp,
  Upload,
} from "lucide-react";
import { recordsToCsv } from "../domain/csv.ts";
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
  collapsed: boolean;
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

interface SmartViewRow {
  id: SmartListId;
  label: string;
  icon: typeof Clock;
}

const SMART_VIEW_ROWS: readonly SmartViewRow[] = [
  { id: "unread_hot", label: "未读", icon: Mail },
  { id: "rotting", label: "待跟进", icon: Clock },
  { id: "todo_apply", label: "待投递", icon: Send },
  { id: "salary_30plus", label: "高薪 ≥30K", icon: TrendingUp },
  { id: "archive", label: "已归档", icon: Archive },
];

export function Sidebar({
  config,
  payload,
  storageMode,
  view,
  activeSmartList,
  smartListCounts,
  urgentCount,
  collapsed,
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
        aria-hidden={collapsed && !mobileOpen ? true : undefined}
      >
        <div className="sidebar-top">
          <div className="sidebar-brand">
            <div className="brand-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none">
                <rect width="24" height="24" rx="6" fill="#14161B" />
                <rect x="5.5" y="6.6" width="8.2" height="2.2" rx="1.1" fill="#FFFFFF" />
                <rect x="5.5" y="10.9" width="12.8" height="2.2" rx="1.1" fill="#FFFFFF" fillOpacity="0.78" />
                <rect x="5.5" y="15.2" width="9.2" height="2.2" rx="1.1" fill="#FFFFFF" fillOpacity="0.48" />
                <circle cx="17.2" cy="7.7" r="2.1" fill="#D97736" />
              </svg>
            </div>
            <h1 className="brand-title">{config.appTitle}</h1>
            <span
              className={`storage-dot ${storageMode}`}
              title={STORAGE_LABELS[storageMode]}
              aria-label={STORAGE_LABELS[storageMode]}
            />
          </div>

          <div className="sidebar-top-actions">
            <button
              type="button"
              className="sidebar-ghost-icon"
              onClick={() => {
                onOpenNewModal();
                onCloseMobile();
              }}
              title="新增机会"
              aria-label="新增机会"
            >
              <Plus size={15} />
            </button>
            <button
              type="button"
              className="sidebar-ghost-icon"
              onClick={() => {
                onOpenCommandPalette();
                onCloseMobile();
              }}
              title="命令面板 (⌘K)"
              aria-label="快速搜索 (⌘K)"
            >
              <Command size={14} />
            </button>
          </div>
        </div>

        <div className="sidebar-scroll">
          <div className="sidebar-section">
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
                <span className="sidebar-icon-slot">
                  <Inbox size={14} />
                </span>
                <span className="sidebar-nav-label">收件箱</span>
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
                <span className="sidebar-icon-slot">
                  <Table2 size={14} />
                </span>
                <span className="sidebar-nav-label">机会列表</span>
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
                <span className="sidebar-icon-slot">
                  <Kanban size={14} />
                </span>
                <span className="sidebar-nav-label">看板</span>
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
                <span className="sidebar-icon-slot">
                  <BarChart3 size={14} />
                </span>
                <span className="sidebar-nav-label">分析</span>
              </span>
            </button>
          </div>

          <div className="sidebar-section">
            <span className="sidebar-section-label">智能视图</span>
            {SMART_VIEW_ROWS.map((item) => {
              const Icon = item.icon;
              const count = smartListCounts[item.id];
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
                    <span className="sidebar-icon-slot" aria-hidden="true">
                      {item.id === "unread_hot" && count > 0 ? (
                        <span className="signal-dot hot" />
                      ) : (
                        <Icon size={14} />
                      )}
                    </span>
                    <span className="sidebar-nav-label">{item.label}</span>
                  </span>
                  <span className="sidebar-count tabular-nums">{count}</span>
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
              <span className="sidebar-icon-slot">
                <BookOpen size={14} />
              </span>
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
              <span className="sidebar-icon-slot">
                <Database size={14} />
              </span>
              <span className="sidebar-nav-label">数据管理</span>
            </span>
            <ChevronUp size={13} style={{ color: "var(--text-muted)" }} />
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

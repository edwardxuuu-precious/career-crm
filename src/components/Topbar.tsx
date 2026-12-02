import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, RefObject } from "react";
import {
  BookOpen,
  ChevronDown,
  FileJson,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  Search,
  Upload,
  X,
} from "lucide-react";
import { recordsToCsv } from "../domain/csv.ts";
import type {
  DataFilePayload,
  StorageMode,
  WorkspaceConfig,
} from "../domain/types.ts";

interface TopbarProps {
  config: WorkspaceConfig;
  payload: DataFilePayload;
  storageMode: StorageMode;
  saving: boolean;
  saveError: string | null;
  search: string;
  onSearchChange: (value: string) => void;
  searchInputRef: RefObject<HTMLInputElement | null>;
  battlePlanOpen: boolean;
  onToggleBattlePlan: () => void;
  onOpenNewModal: () => void;
  onImportJson: (raw: unknown) => void;
  onResetToDemo: () => Promise<void>;
  onNotifyError: (message: string) => void;
}

const STORAGE_LABELS: Record<StorageMode, string> = {
  local: "本地私密库已同步",
  demo: "演示模式 · 编辑后自动写入本地",
  browser: "浏览器离线缓存",
};

function downloadFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function getDateSuffix(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function Topbar({
  config,
  payload,
  storageMode,
  saving,
  saveError,
  search,
  onSearchChange,
  searchInputRef,
  battlePlanOpen,
  onToggleBattlePlan,
  onOpenNewModal,
  onImportJson,
  onResetToDemo,
  onNotifyError,
}: TopbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuWrapRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;

    const handleMouseDown = (event: MouseEvent) => {
      if (
        menuWrapRef.current &&
        event.target instanceof Node &&
        !menuWrapRef.current.contains(event.target)
      ) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  const handleExportJson = () => {
    setMenuOpen(false);
    downloadFile(
      `career-crm-${getDateSuffix()}.json`,
      JSON.stringify(payload, null, 2),
      "application/json;charset=utf-8"
    );
  };

  const handleExportCsv = () => {
    setMenuOpen(false);
    const csv = `\uFEFF${recordsToCsv(payload.records)}`;
    downloadFile(
      `career-crm-${getDateSuffix()}.csv`,
      csv,
      "text/csv;charset=utf-8"
    );
  };

  const handleImportClick = () => {
    setMenuOpen(false);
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
    } catch (err) {
      onNotifyError(
        err instanceof Error ? `导入失败：${err.message}` : "导入失败：JSON 格式无效"
      );
    }
  };

  const handleReset = () => {
    setMenuOpen(false);
    if (window.confirm("确认清空本地改动并恢复默认演示数据吗？")) {
      void onResetToDemo();
    }
  };

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <div className="topbar-brand">
          <div className="brand-mark" aria-hidden="true">
            CM
          </div>
          <div className="brand-title-group">
            <div className="brand-title-row">
              <h1 className="brand-title">{config.appTitle}</h1>
              <span className="count-pill tabular-nums">
                {payload.records.length} 家
              </span>
              {config.snapshotLabel ? (
                <span className="badge badge-micro">{config.snapshotLabel}</span>
              ) : null}
            </div>
            <div className="storage-badge">
              <span className={`storage-dot ${storageMode}`} aria-hidden="true" />
              <span>{STORAGE_LABELS[storageMode]}</span>
              {saving ? (
                <span className="save-status">· 保存中…</span>
              ) : saveError ? (
                <span className="save-status error">· {saveError}</span>
              ) : null}
            </div>
          </div>
        </div>

        <div className="topbar-actions">
          <div className="search-box">
            <Search size={15} className="search-icon" aria-hidden="true" />
            <input
              ref={searchInputRef}
              type="text"
              className="search-input"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="搜索公司、岗位、JD、话术…"
              aria-label="搜索岗位"
            />
            {search ? (
              <button
                type="button"
                className="search-clear"
                onClick={() => onSearchChange("")}
                aria-label="清空搜索"
              >
                <X size={13} />
              </button>
            ) : (
              <kbd className="search-kbd" aria-hidden="true">
                /
              </kbd>
            )}
          </div>

          <button
            type="button"
            className={`btn ${battlePlanOpen ? "btn-active" : ""}`}
            onClick={onToggleBattlePlan}
            aria-expanded={battlePlanOpen}
          >
            <BookOpen size={15} />
            <span>作战手册</span>
          </button>

          <button type="button" className="btn btn-primary" onClick={onOpenNewModal}>
            <Plus size={15} />
            <span>新增岗位</span>
          </button>

          <div className="menu-wrap" ref={menuWrapRef}>
            <button
              type="button"
              className="btn"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
            >
              <span>更多</span>
              <ChevronDown size={14} />
            </button>
            {menuOpen ? (
              <div className="menu-dropdown" role="menu">
                <button type="button" className="menu-item" role="menuitem" onClick={handleExportJson}>
                  <FileJson size={15} />
                  <span>导出 JSON</span>
                </button>
                <button type="button" className="menu-item" role="menuitem" onClick={handleExportCsv}>
                  <FileSpreadsheet size={15} />
                  <span>导出 CSV</span>
                </button>
                <button type="button" className="menu-item" role="menuitem" onClick={handleImportClick}>
                  <Upload size={15} />
                  <span>导入 JSON</span>
                </button>
                <div className="menu-divider" />
                <button
                  type="button"
                  className="menu-item danger"
                  role="menuitem"
                  onClick={handleReset}
                >
                  <RotateCcw size={15} />
                  <span>恢复默认</span>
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
        </div>
      </div>
    </header>
  );
}

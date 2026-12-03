import { useEffect, useMemo, useRef, useState } from "react";
import { BattlePlanModal } from "./components/BattlePlanModal.tsx";
import { CommandPalette } from "./components/CommandPalette.tsx";
import { DetailDrawer } from "./components/DetailDrawer.tsx";
import { HeaderBar } from "./components/HeaderBar.tsx";
import { InboxView } from "./components/InboxView.tsx";
import { InsightsView } from "./components/InsightsView.tsx";
import { KanbanView } from "./components/KanbanView.tsx";
import { NewJobModal } from "./components/NewJobModal.tsx";
import { Sidebar } from "./components/Sidebar.tsx";
import { TableView } from "./components/TableView.tsx";
import { Toast } from "./components/Toast.tsx";
import { copyTextToClipboard } from "./components/uiHelpers.ts";
import { isRottingOrDue, isUnreadHot } from "./domain/rotting.ts";
import { STAGE_MAP } from "./domain/stages.ts";
import type { FilterState, ViewMode } from "./domain/types.ts";
import { useCareerStore } from "./state/useCareerStore.ts";

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
    return true;
  }
  return target.isContentEditable;
}

const KEY_TO_VIEW: Record<string, ViewMode> = {
  "1": "inbox",
  "2": "table",
  "3": "kanban",
  "4": "insights",
};

export function App() {
  const store = useCareerStore();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [inboxInspectorOpen, setInboxInspectorOpen] = useState(false);
  const [drawerInspectorOpen, setDrawerInspectorOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const urgentCount = useMemo(
    () =>
      store.records.filter(
        (r) =>
          STAGE_MAP[r.stage].group !== "archive" &&
          (isUnreadHot(r) ||
            isRottingOrDue(r) ||
            r.stage === "interviewing" ||
            r.stage === "action_now" ||
            (r.stage === "resume_review" && r.priority === "P0"))
      ).length,
    [store.records]
  );

  const handleCopyToast = (company: string) => {
    store.notifyToast(`已复制「${company}」沟通话术`, "success", false);
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        store.setCommandPaletteOpen((prev) => !prev);
        return;
      }

      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.key === "Escape") {
        if (store.commandPaletteOpen) {
          event.preventDefault();
          store.setCommandPaletteOpen(false);
          return;
        }
        if (store.newModalOpen) {
          event.preventDefault();
          store.setNewModalOpen(false);
          return;
        }
        if (store.battlePlanOpen) {
          event.preventDefault();
          store.setBattlePlanOpen(false);
          return;
        }
        if (mobileSidebarOpen) {
          event.preventDefault();
          setMobileSidebarOpen(false);
          return;
        }
        if (store.view !== "inbox" && store.activeRecordId !== null) {
          event.preventDefault();
          store.setActiveRecordId(null);
          return;
        }
        if (store.selectedIds.size > 0) {
          event.preventDefault();
          store.clearSelection();
        }
        return;
      }

      if (
        store.commandPaletteOpen ||
        store.newModalOpen ||
        store.battlePlanOpen ||
        isEditableElement(event.target)
      ) {
        return;
      }

      if (event.key === "[") {
        event.preventDefault();
        setSidebarCollapsed((prev) => !prev);
        return;
      }

      if (event.key === "/") {
        event.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      const mappedView = KEY_TO_VIEW[event.key];
      if (mappedView) {
        event.preventDefault();
        store.setView(mappedView);
        return;
      }

      const drawerOpen = store.view !== "inbox" && store.activeRecordId !== null;

      if (event.key.toLowerCase() === "i") {
        if (store.view === "inbox") {
          event.preventDefault();
          setInboxInspectorOpen((prev) => !prev);
          return;
        }
        if (drawerOpen) {
          event.preventDefault();
          setDrawerInspectorOpen((prev) => !prev);
          return;
        }
      }

      if (
        (store.view === "inbox" || drawerOpen) &&
        (event.key === "j" || event.key === "ArrowDown")
      ) {
        event.preventDefault();
        store.navigateRecord("next");
        return;
      }

      if (
        (store.view === "inbox" || drawerOpen) &&
        (event.key === "k" || event.key === "ArrowUp")
      ) {
        event.preventDefault();
        store.navigateRecord("prev");
        return;
      }

      if (drawerOpen && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
        event.preventDefault();
        store.navigateRecord(event.key === "ArrowLeft" ? "prev" : "next");
        return;
      }

      if (store.view === "inbox" && event.key.toLowerCase() === "e" && store.activeRecord) {
        event.preventDefault();
        store.advanceAndNext(store.activeRecord.id);
        return;
      }

      if (
        (store.view === "inbox" || drawerOpen) &&
        event.key.toLowerCase() === "c" &&
        store.activeRecord?.script.trim()
      ) {
        event.preventDefault();
        const targetRecord = store.activeRecord;
        void copyTextToClipboard(targetRecord.script).then((ok) => {
          if (ok) {
            store.notifyToast(`已复制「${targetRecord.company}」沟通话术`, "success", false);
          }
        });
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    mobileSidebarOpen,
    store.activeRecord,
    store.activeRecordId,
    store.advanceAndNext,
    store.battlePlanOpen,
    store.clearSelection,
    store.commandPaletteOpen,
    store.navigateRecord,
    store.newModalOpen,
    store.notifyToast,
    store.selectedIds.size,
    store.setActiveRecordId,
    store.setBattlePlanOpen,
    store.setCommandPaletteOpen,
    store.setNewModalOpen,
    store.setView,
    store.view,
  ]);

  const handleInsightsDrilldown = (patch: Partial<FilterState>) => {
    store.updateFilter(patch);
    store.setView("table");
  };

  return (
    <div className={`crm-shell ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
      <Sidebar
        config={store.config}
        payload={store.payload}
        storageMode={store.storageMode}
        view={store.view}
        activeSmartList={store.activeSmartList}
        smartListCounts={store.smartListCounts}
        urgentCount={urgentCount}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onSelectView={store.setView}
        onApplySmartList={store.applySmartList}
        onOpenCommandPalette={() => store.setCommandPaletteOpen(true)}
        onOpenNewModal={() => store.setNewModalOpen(true)}
        onOpenBattlePlan={() => store.setBattlePlanOpen(true)}
        onImportJson={store.importJsonPayload}
        onResetToDemo={store.resetToDemo}
        onNotifyError={(msg) => store.notifyToast(msg, "error", false)}
      />

      <div className="crm-main">
        <HeaderBar
          view={store.view}
          activeSmartList={store.activeSmartList}
          filter={store.filter}
          filterOptions={store.filterOptions}
          filteredCount={store.filteredRecords.length}
          totalCount={store.records.length}
          saving={store.saving}
          saveError={store.saveError}
          sidebarCollapsed={sidebarCollapsed}
          inspectorOpen={inboxInspectorOpen}
          searchInputRef={searchInputRef}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          onToggleSidebar={() => setSidebarCollapsed((prev) => !prev)}
          onToggleInspector={() => setInboxInspectorOpen((prev) => !prev)}
          onUpdateFilter={store.updateFilter}
          onResetFilter={store.resetFilter}
        />

        <main className="crm-viewport">
          {store.loading ? (
            <section className="empty-state">
              <h3>正在载入求职工作台…</h3>
              <p>正在同步本地档案与漏斗状态</p>
            </section>
          ) : store.view === "inbox" ? (
            <InboxView
              queueRecords={store.inboxQueueRecords}
              activeRecord={store.activeRecord}
              inboxTab={store.inboxTab}
              inspectorOpen={inboxInspectorOpen}
              privacyKeywords={store.config.privacyKeywords ?? []}
              onChangeTab={store.setInboxTab}
              onSelectRecord={store.setActiveRecordId}
              onSetInspectorOpen={setInboxInspectorOpen}
              onChangeStage={store.changeStage}
              onAdvanceAndNext={store.advanceAndNext}
              onUpdateRecord={store.updateRecord}
              onDeleteRecord={store.deleteRecord}
              onAddHistoryLog={store.addHistoryLog}
              onDeleteHistoryLog={store.deleteHistoryLog}
              onToggleCheck={store.toggleCheck}
              onCopySuccess={handleCopyToast}
              onResetToAll={() => store.applySmartList("all_records")}
            />
          ) : store.view === "table" ? (
            <TableView
              records={store.filteredRecords}
              filter={store.filter}
              selectedIds={store.selectedIds}
              onUpdateFilter={store.updateFilter}
              onResetFilter={store.resetFilter}
              onChangeStage={store.changeStage}
              onUpdateRecord={store.updateRecord}
              onOpenDetail={store.setActiveRecordId}
              onCopySuccess={handleCopyToast}
              onToggleSelect={store.toggleSelect}
              onSelectMany={store.selectMany}
              onClearSelection={store.clearSelection}
              onBulkChangeStage={store.bulkChangeStage}
              onBulkChangePriority={store.bulkChangePriority}
              onBulkSetDueDate={store.bulkSetDueDate}
              onBulkDelete={store.bulkDelete}
            />
          ) : store.view === "kanban" ? (
            <KanbanView
              records={store.filteredRecords}
              kanbanScope={store.kanbanScope}
              onChangeScope={store.setKanbanScope}
              onChangeStage={store.changeStage}
              onAdvanceStage={store.advanceStage}
              onOpenDetail={store.setActiveRecordId}
              onCopySuccess={handleCopyToast}
            />
          ) : (
            <InsightsView
              insights={store.insights}
              onApplyDrilldown={handleInsightsDrilldown}
            />
          )}
        </main>
      </div>

      {store.view !== "inbox" ? (
        <DetailDrawer
          record={store.activeRecord}
          privacyKeywords={store.config.privacyKeywords ?? []}
          activeIndex={store.activeIndexInFiltered}
          totalFiltered={store.navListLength}
          inspectorOpen={drawerInspectorOpen}
          onSetInspectorOpen={setDrawerInspectorOpen}
          onClose={() => store.setActiveRecordId(null)}
          onNavigate={store.navigateRecord}
          onChangeStage={store.changeStage}
          onUpdateRecord={store.updateRecord}
          onDeleteRecord={store.deleteRecord}
          onAddHistoryLog={store.addHistoryLog}
          onDeleteHistoryLog={store.deleteHistoryLog}
          onToggleCheck={store.toggleCheck}
          onCopySuccess={handleCopyToast}
        />
      ) : null}

      <CommandPalette
        open={store.commandPaletteOpen}
        records={store.records}
        payload={store.payload}
        onClose={() => store.setCommandPaletteOpen(false)}
        onJumpToRecord={store.jumpToRecord}
        onSelectView={store.setView}
        onApplySmartList={store.applySmartList}
        onOpenNewModal={() => store.setNewModalOpen(true)}
        onOpenBattlePlan={() => store.setBattlePlanOpen(true)}
      />

      <BattlePlanModal
        config={store.config}
        open={store.battlePlanOpen}
        onClose={() => store.setBattlePlanOpen(false)}
      />

      <NewJobModal
        open={store.newModalOpen}
        onClose={() => store.setNewModalOpen(false)}
        onCreate={store.createRecord}
      />

      <Toast
        toast={store.toast}
        canUndo={store.canUndo}
        onUndo={store.undoLastAction}
        onDismiss={store.dismissToast}
      />
    </div>
  );
}

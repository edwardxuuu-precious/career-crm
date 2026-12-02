import { useEffect, useRef } from "react";
import { BattlePlanStrip } from "./components/BattlePlanStrip.tsx";
import { DetailDrawer } from "./components/DetailDrawer.tsx";
import { FilterToolbar } from "./components/FilterToolbar.tsx";
import { FocusView } from "./components/FocusView.tsx";
import { FunnelStrip } from "./components/FunnelStrip.tsx";
import { InsightsView } from "./components/InsightsView.tsx";
import { KanbanView } from "./components/KanbanView.tsx";
import { NewJobModal } from "./components/NewJobModal.tsx";
import { TableView } from "./components/TableView.tsx";
import { Toast } from "./components/Toast.tsx";
import { Topbar } from "./components/Topbar.tsx";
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
  "1": "focus",
  "2": "kanban",
  "3": "table",
  "4": "insights",
};

export function App() {
  const store = useCareerStore();
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.key === "Escape") {
        if (store.newModalOpen) {
          event.preventDefault();
          store.setNewModalOpen(false);
          return;
        }
        if (store.activeRecordId !== null) {
          event.preventDefault();
          store.setActiveRecordId(null);
        }
        return;
      }

      if (isEditableElement(event.target)) return;

      if (event.key === "/" && !store.newModalOpen) {
        event.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      const mappedView = KEY_TO_VIEW[event.key];
      if (mappedView && !store.newModalOpen) {
        event.preventDefault();
        store.setView(mappedView);
        return;
      }

      if (
        store.activeRecordId !== null &&
        !store.newModalOpen &&
        (event.key === "ArrowLeft" || event.key === "ArrowRight")
      ) {
        event.preventDefault();
        store.navigateDrawer(event.key === "ArrowLeft" ? "prev" : "next");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    store.activeRecordId,
    store.navigateDrawer,
    store.newModalOpen,
    store.setActiveRecordId,
    store.setNewModalOpen,
    store.setView,
  ]);

  const handleInsightsDrilldown = (patch: Partial<FilterState>) => {
    store.updateFilter(patch);
    store.setView("focus");
  };

  const handleCopyToast = (company: string) => {
    store.notifyToast(`已复制「${company}」沟通话术`, "success", false);
  };

  return (
    <div className="app-shell">
      <Topbar
        config={store.config}
        payload={store.payload}
        storageMode={store.storageMode}
        saving={store.saving}
        saveError={store.saveError}
        search={store.filter.search}
        onSearchChange={(value) => store.updateFilter({ search: value })}
        searchInputRef={searchInputRef}
        battlePlanOpen={store.battlePlanOpen}
        onToggleBattlePlan={() => store.setBattlePlanOpen((prev) => !prev)}
        onOpenNewModal={() => store.setNewModalOpen(true)}
        onImportJson={store.importJsonPayload}
        onResetToDemo={store.resetToDemo}
        onNotifyError={(msg) => store.notifyToast(msg, "error", false)}
      />

      <main className="app-main">
        <BattlePlanStrip
          config={store.config}
          open={store.battlePlanOpen}
          onClose={() => store.setBattlePlanOpen(false)}
        />

        <FunnelStrip
          insights={store.insights}
          filter={store.filter}
          onSelectStage={store.selectFunnelStage}
        />

        <FilterToolbar
          view={store.view}
          onViewChange={store.setView}
          filter={store.filter}
          onUpdateFilter={store.updateFilter}
          onResetFilter={store.resetFilter}
          filterOptions={store.filterOptions}
          filteredCount={store.filteredRecords.length}
          totalCount={store.records.length}
        />

        {store.loading ? (
          <section className="panel empty-state">
            <h3>正在载入求职工作台…</h3>
            <p>正在同步本地档案与漏斗状态</p>
          </section>
        ) : store.view === "focus" ? (
          <FocusView
            records={store.filteredRecords}
            totalCount={store.records.length}
            filter={store.filter}
            onOpenDetail={store.setActiveRecordId}
            onAdvanceStage={store.advanceStage}
            onResetFilter={store.resetFilter}
            onOpenNewModal={() => store.setNewModalOpen(true)}
            onCopySuccess={handleCopyToast}
          />
        ) : store.view === "kanban" ? (
          <KanbanView
            records={store.filteredRecords}
            kanbanScope={store.kanbanScope}
            onChangeScope={store.setKanbanScope}
            onChangeStage={store.changeStage}
            onAdvanceStage={store.advanceStage}
            onOpenDetail={store.setActiveRecordId}
          />
        ) : store.view === "table" ? (
          <TableView
            records={store.filteredRecords}
            filter={store.filter}
            onUpdateFilter={store.updateFilter}
            onChangeStage={store.changeStage}
            onOpenDetail={store.setActiveRecordId}
          />
        ) : (
          <InsightsView
            insights={store.insights}
            onApplyDrilldown={handleInsightsDrilldown}
          />
        )}
      </main>

      <DetailDrawer
        record={store.activeRecord}
        privacyKeywords={store.config.privacyKeywords ?? []}
        activeIndex={store.activeIndexInFiltered}
        totalFiltered={store.filteredRecords.length}
        onClose={() => store.setActiveRecordId(null)}
        onNavigate={store.navigateDrawer}
        onChangeStage={store.changeStage}
        onUpdateRecord={store.updateRecord}
        onDeleteRecord={store.deleteRecord}
        onAddHistoryLog={store.addHistoryLog}
        onDeleteHistoryLog={store.deleteHistoryLog}
        onToggleCheck={store.toggleCheck}
        onCopySuccess={handleCopyToast}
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

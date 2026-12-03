import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import demoSeed from "../data/demo.json";
import { App } from "../src/App.tsx";
import { BattlePlanModal } from "../src/components/BattlePlanModal.tsx";
import { CommandPalette } from "../src/components/CommandPalette.tsx";
import { DetailDrawer } from "../src/components/DetailDrawer.tsx";
import { HeaderBar } from "../src/components/HeaderBar.tsx";
import { InboxView } from "../src/components/InboxView.tsx";
import { InsightsView } from "../src/components/InsightsView.tsx";
import { KanbanView } from "../src/components/KanbanView.tsx";
import { NewJobModal } from "../src/components/NewJobModal.tsx";
import { Sidebar } from "../src/components/Sidebar.tsx";
import { TableView } from "../src/components/TableView.tsx";
import { DEFAULT_FILTER } from "../src/domain/filters.ts";
import { computeInsights } from "../src/domain/insights.ts";
import { parseDataFilePayload } from "../src/domain/validation.ts";

const noop = () => {};

describe("v2 UI component rendering", () => {
  const payload = parseDataFilePayload(demoSeed);
  const insights = computeInsights(payload.records);
  const active = payload.records[0];
  if (!active) {
    throw new Error("Expected demo seed to contain at least one record");
  }
  const smartCounts = {
    all_records: payload.records.length,
    inbox_priority: insights.activeCount,
    unread_hot: insights.unreadHotCount,
    rotting: insights.rottingCount,
    interviewing: insights.interviewingCount,
    action_now: insights.actionNowCount,
    p0_resume: 1,
    todo_apply: insights.backlogCount,
    salary_30plus: 6,
    archive: insights.archiveCount,
  };

  it("renders App shell, Sidebar, HeaderBar, and InboxView 3-pane workspace", () => {
    const appHtml = renderToStaticMarkup(createElement(App));
    expect(appHtml).toContain("今日收件箱");
    expect(appHtml).toContain("新增机会");

    const sidebarHtml = renderToStaticMarkup(
      createElement(Sidebar, {
        config: payload.config,
        payload,
        storageMode: "demo",
        view: "inbox",
        activeSmartList: "inbox_priority",
        smartListCounts: smartCounts,
        urgentCount: 6,
        mobileOpen: false,
        onCloseMobile: noop,
        onSelectView: noop,
        onApplySmartList: noop,
        onOpenCommandPalette: noop,
        onOpenNewModal: noop,
        onOpenBattlePlan: noop,
        onImportJson: noop,
        onResetToDemo: async () => {},
        onNotifyError: noop,
      })
    );
    expect(sidebarHtml).toContain("停滞预警");
    expect(sidebarHtml).toContain("起薪 ≥ 30K");
    expect(sidebarHtml).toContain("作战手册");

    const headerHtml = renderToStaticMarkup(
      createElement(HeaderBar, {
        view: "inbox",
        activeSmartList: "inbox_priority",
        filter: DEFAULT_FILTER,
        filterOptions: { batches: ["首批跟进"], districts: ["南山"] },
        filteredCount: 8,
        totalCount: 14,
        saving: false,
        saveError: null,
        searchInputRef: { current: null },
        onOpenMobileSidebar: noop,
        onViewChange: noop,
        onUpdateFilter: noop,
        onResetFilter: noop,
        onOpenCommandPalette: noop,
      })
    );
    expect(headerHtml).toContain("8 / 14");
    expect(headerHtml).toContain("筛选");

    const inboxHtml = renderToStaticMarkup(
      createElement(InboxView, {
        queueRecords: payload.records.slice(0, 8),
        activeRecord: active,
        inboxTab: "filtered",
        sortBy: "urgency",
        privacyKeywords: [],
        onChangeTab: noop,
        onSelectRecord: noop,
        onChangeStage: noop,
        onAdvanceAndNext: noop,
        onUpdateRecord: noop,
        onDeleteRecord: noop,
        onAddHistoryLog: noop,
        onDeleteHistoryLog: noop,
        onToggleCheck: noop,
        onResetToAll: noop,
      })
    );
    expect(inboxHtml).toContain(active.company);
    expect(inboxHtml).toContain("排雷 4 问");
    expect(inboxHtml).toContain("跟进时间轴");
  });

  it("renders TableView with BulkActionBar, KanbanView, InsightsView, and modals", () => {
    const tableHtml = renderToStaticMarkup(
      createElement(TableView, {
        records: payload.records,
        filter: DEFAULT_FILTER,
        selectedIds: new Set(["demo-01", "demo-02"]),
        onUpdateFilter: noop,
        onResetFilter: noop,
        onChangeStage: noop,
        onUpdateRecord: noop,
        onOpenDetail: noop,
        onToggleSelect: noop,
        onSelectMany: noop,
        onClearSelection: noop,
        onBulkChangeStage: noop,
        onBulkChangePriority: noop,
        onBulkSetDueDate: noop,
        onBulkDelete: noop,
      })
    );
    expect(tableHtml).toContain("已选 2 家");
    expect(tableHtml).toContain("设今日跟进");

    const kanbanHtml = renderToStaticMarkup(
      createElement(KanbanView, {
        records: payload.records,
        kanbanScope: "active5",
        onChangeScope: noop,
        onChangeStage: noop,
        onAdvanceStage: noop,
        onOpenDetail: noop,
      })
    );
    expect(kanbanHtml).toContain("面试推进");
    expect(kanbanHtml).toContain("均起薪");

    const insightsHtml = renderToStaticMarkup(
      createElement(InsightsView, {
        insights,
        onApplyDrilldown: noop,
      })
    );
    expect(insightsHtml).toContain("停滞 / 逾期预警");
    expect(insightsHtml).toContain("优先级 × 阶段矩阵");

    const paletteHtml = renderToStaticMarkup(
      createElement(CommandPalette, {
        open: true,
        records: payload.records,
        payload,
        onClose: noop,
        onJumpToRecord: noop,
        onSelectView: noop,
        onApplySmartList: noop,
        onOpenNewModal: noop,
        onOpenBattlePlan: noop,
      })
    );
    expect(paletteHtml).toContain("高优机会直达");
    expect(paletteHtml).toContain("导出 CSV 表格");

    const battleHtml = renderToStaticMarkup(
      createElement(BattlePlanModal, {
        config: payload.config,
        open: true,
        onClose: noop,
      })
    );
    expect(battleHtml).toContain("求职作战手册");

    const drawerHtml = renderToStaticMarkup(
      createElement(DetailDrawer, {
        record: active,
        privacyKeywords: [],
        activeIndex: 0,
        totalFiltered: 14,
        onClose: noop,
        onNavigate: noop,
        onChangeStage: noop,
        onUpdateRecord: noop,
        onDeleteRecord: noop,
        onAddHistoryLog: noop,
        onDeleteHistoryLog: noop,
        onToggleCheck: noop,
      })
    );
    expect(drawerHtml).toContain("1 / 14");

    const newModalHtml = renderToStaticMarkup(
      createElement(NewJobModal, {
        open: true,
        onClose: noop,
        onCreate: noop,
      })
    );
    expect(newModalHtml).toContain("新增求职机会");
    expect(newModalHtml).toContain("跟进截止日");
  });
});

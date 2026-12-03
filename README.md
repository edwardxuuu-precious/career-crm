# 求职管理 · Career CRM v2

A local-first desktop CRM for managing job search pipelines across 9 funnel stages, built with Vite, React, TypeScript, and a Node JSON persistence server.

## Privacy design: `local.json` and `demo.json`

The repository separates public sample data from your private search records:

- `data/demo.json` is tracked in git and holds 14 fictional companies covering all 9 stages, next actions, follow-up due dates, and deal-rotting states.
- `data/local.json` is listed in `.gitignore` and never committed.
- On `GET /api/data`, the server reads `data/local.json` when present, or falls back to `data/demo.json`.
- On `PUT /api/data`, the server writes atomically via a temporary file rename into `data/local.json` without modifying `data/demo.json`.
- On `POST /api/data/reset`, the server removes `data/local.json` and returns `data/demo.json`.
- If `/api/data` is unreachable, the client reads and writes `localStorage` under `career_crm_fallback_v1` and seeds initial state from `data/demo.json`.

## Workspace architecture

Career CRM v2 runs inside a fixed 100vh desktop shell (`232px` sidebar, `50px` header bar, and full-bleed workspace views):

- **Today Inbox (`inbox`, default view)**: Three-pane workspace with a compact priority queue (`336px`, tabs for `优先待办`, `当前筛选`, and `待投递`), a central editorial stream (Next Action bar, auto-saving copyable script box with non-blocking PII checks, JD analysis, interview talking points, activity timeline, and notes), and an inline-editable `288px` property inspector with a 4-item due-diligence checklist and tags.
- **High-density Table (`table`)**: Spreadsheet layout with row multi-select checkboxes, inline stage, priority, salary, and follow-up date editing, and a floating **Bulk Action Bar** supporting atomic bulk stage changes, priority updates, due-date assignment, and deletion with single-click undo.
- **Deal Rotting & Next Action engine (`src/domain/rotting.ts`)**: Evaluates overdue/today `nextDueDate` values and stage-specific inactivity SLAs (`action_now` 1d, `read_waiting` 2d, `sent_unread` / `interviewing` 3d, `resume_review` 4d/7d) to compute rotting alerts and deterministic `getUrgencyScore` ordering.
- **Pipeline Kanban (`kanban`)**: Supports 5 active columns, 6 columns with `待投递清单`, or all 9 columns, with column average salary and P0 counts, compact 3-line cards, hover micro-actions, and drag-and-drop transitions.
- **Command Palette (`⌘K` / `Ctrl+K`)**: Instant fuzzy jump across all companies and quick actions (view switching, smart lists, new record, battle plan, JSON/CSV export).
- **Insights (`insights`)**: Displays active pipeline KPIs, rotting and due counts, clickable funnel/salary/district/batch charts, and a clickable priority-by-stage matrix.

## Keyboard shortcuts

- `⌘K` / `Ctrl+K`: Open or close the Command Palette.
- `/`: Focus the quick filter input.
- `1`, `2`, `3`, `4`: Switch between `收件箱`, `列表`, `看板`, and `分析`.
- `J` / `ArrowDown` and `K` / `ArrowUp`: Navigate the Inbox queue or open Detail Drawer records.
- `E`: Advance the selected Inbox record to its next funnel stage and move to the next item.
- `C`: Copy the selected record's outreach script.
- `Escape`: Close open modals, the Command Palette, the Detail Drawer, or clear table selection.

## Quick start

Requires Node.js 20+ and `pnpm`.

### Development mode

```bash
pnpm install
pnpm dev
```

Vite serves the frontend on `http://127.0.0.1:5173` and mounts `/api/data` in the same process.

### Production mode

```bash
pnpm install
pnpm build
pnpm start
```

`server/index.mjs` serves `dist/` and `/api/data` on `http://127.0.0.1:4173`. Set `HOST` or `PORT` to override the bind address.

### macOS one-click launcher

Double-click `scripts/start-app.command` in Finder or run `./scripts/start-app.command`. The script builds `dist/` if missing, starts `server/index.mjs` when port `4173` is idle, and opens `http://127.0.0.1:4173`.

## Data schema

`data/demo.json` and `data/local.json` share the `DataFilePayload` shape in `src/domain/types.ts`. All fields added in v2 (`nextAction` and `nextDueDate`) are optional, so existing v1 `data/local.json` files load unchanged:

```json
{
	"version": 1,
	"config": {
		"appTitle": "求职管理",
		"profileTagline": "Role focus and target compensation summary",
		"snapshotLabel": "Workspace label",
		"privacyKeywords": [],
		"battlePlan": [
			{ "title": "Section title", "items": ["Actionable rule"] }
		]
	},
	"records": [
		{
			"id": "job-01",
			"company": "Example Corp",
			"role": "Senior Product Manager",
			"salary": "35-48K",
			"salaryMin": 35,
			"district": "南山",
			"address": "District address",
			"stage": "todo_apply",
			"priority": "P0",
			"fundingScale": "Series B",
			"recruiter": "Recruiter title",
			"resumeVer": "v3.1",
			"lastTime": "2026-12-03 10:30",
			"lastStatus": "Status text",
			"nextAction": "Follow up with hiring manager",
			"nextDueDate": "2026-12-04",
			"history": [{ "time": "2026-12-03 10:30", "event": "Event summary" }],
			"strategy": "Next move",
			"scriptLabel": "Script label",
			"script": "Outreach message",
			"url": "https://example.com/jobs/1",
			"tags": ["TagA"],
			"jdSummary": "Role responsibilities and requirements",
			"pitchAngle": "Key differentiator to emphasize",
			"interviewDetails": ["Topic 1", "Topic 2"],
			"sourceType": "官网核验",
			"batchTag": "首批跟进"
		}
	]
}
```

Valid `stage` values live in `src/domain/stages.ts`: `interviewing`, `action_now`, `resume_review`, `read_waiting`, `sent_unread`, `todo_apply`, `low_salary_hold`, `rejected`, and `ignored_off`.

## Verification commands

```bash
pnpm exec tsc --noEmit
pnpm test
pnpm build
```

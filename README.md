# 求职管理 · Career CRM

A local-first job search CRM built with Vite, React, TypeScript, and a lightweight Node JSON persistence server. Track active applications across 9 funnel stages, prepare role-specific talking points and interview notes, and keep all personal job data in a gitignored local file.

## Privacy design: local.json and demo.json

The repository separates public sample data from your private search records:

- `data/demo.json` is tracked in git and holds 14 fictional companies covering all 9 stages.
- `data/local.json` is listed in `.gitignore` and never committed.
- On `GET /api/data`, the server reads `data/local.json` if it exists, otherwise it falls back to `data/demo.json`.
- On `PUT /api/data`, the server writes atomically via a temporary file and rename into `data/local.json`. It never overwrites `data/demo.json`.
- On `POST /api/data/reset`, the server removes `data/local.json` and returns `data/demo.json`.
- If `/api/data` is unreachable (for example on static hosting), the client reads and writes `localStorage` under `career_crm_fallback_v1` and seeds initial state from `data/demo.json`.

## Features

- **Focus view (`今日聚焦`)**: Groups unread messages (`未读急回`), priority items (`面试推进` and `待我行动`), `P0` resume follow-ups, 48-hour follow-ups, and prioritized backlog targets (`待投递清单`). Each card displays `JD 简介`, `重点切入方向`, `下一步策略`, collapsible `面试详细聊的细节`, copyable warm script cards, and single-click stage advancement with undo.
- **Kanban view (`漏斗看板`)**: Supports 5 active columns, 6 columns with `待投递清单`, or all 9 columns with drag-and-drop stage transitions and undo.
- **Table view (`明细表格`)**: Supports bidirectional column sorting, inline stage selectors, JD links, script copying, and detail opening.
- **Insights view (`数据总览`)**: Shows funnel counts, district distribution, salary tiers (`>=40K`, `30-39K`, `20-29K`, `<20K`, `待核`), batch and source breakdowns, and a clickable priority-by-stage matrix.
- **Detail drawer (`详情与面试备战`)**: Supports keyboard navigation (`ArrowLeft` and `ArrowRight`), full inline field editing, auto-saving scripts with non-blocking phone/email/keyword checks, newest-first timeline logging, a 4-item due-diligence checklist, and record deletion with undo.
- **Import and export**: Supports full JSON backup import/export and RFC-4180 CSV export.

## Quick start

Requires Node.js 20+ and `pnpm`.

### Development mode

```bash
pnpm install
pnpm dev
```

Vite serves the frontend on `http://127.0.0.1:5173` and mounts the `/api/data` middleware directly in the same process.

### Production mode

```bash
pnpm install
pnpm build
pnpm start
```

`server/index.mjs` serves the built `dist/` assets and `/api/data` endpoints on `http://127.0.0.1:4173`. Set `HOST` or `PORT` environment variables to override the bind address.

### macOS one-click launcher

Double-click `scripts/start-app.command` in Finder (or run `./scripts/start-app.command`). The script builds `dist/` if missing, starts `server/index.mjs` when port `4173` is idle, and opens `http://127.0.0.1:4173` in your default browser.

## Install as a desktop PWA

1. Start the app locally with `pnpm start` or `pnpm dev`.
2. Open the local URL in Chrome or Edge.
3. Click the **Install** icon in the address bar (or open **Safari -> File -> Add to Dock** on macOS) to run Career CRM in a standalone window.

## Data schema

`data/demo.json` and `data/local.json` share the `DataFilePayload` shape defined in `src/domain/types.ts`:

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
      "lastTime": "2026-04-15 10:30",
      "lastStatus": "Status text",
      "history": [{ "time": "2026-04-15 10:30", "event": "Event summary" }],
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

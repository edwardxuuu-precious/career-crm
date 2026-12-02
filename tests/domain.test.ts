import { describe, expect, it } from "vitest";
import { escapeCsvCell, recordsToCsv } from "../src/domain/csv.ts";
import {
  classifyDistrict,
  DEFAULT_FILTER,
  filterRecords,
  getFilterOptions,
  getSalaryTier,
  isDefaultFilter,
  isUnreadHot,
  matchesSalary,
  parseTimeKey,
  sortRecords,
} from "../src/domain/filters.ts";
import { computeInsights } from "../src/domain/insights.ts";
import { findPrivacyWarnings } from "../src/domain/privacy.ts";
import { PRIORITIES, STAGE_IDS, STAGES } from "../src/domain/stages.ts";
import type { JobRecord } from "../src/domain/types.ts";
import {
  DEFAULT_WORKSPACE_CONFIG,
  formatNowStamp,
  normalizeJobRecord,
  parseDataFilePayload,
} from "../src/domain/validation.ts";

declare const process: {
  cwd(): string;
  getBuiltinModule(id: "node:fs"): {
    readFileSync(filePath: string, encoding: "utf8"): string;
  };
  getBuiltinModule(id: "node:path"): {
    resolve(...paths: string[]): string;
  };
};

const fs = process.getBuiltinModule("node:fs");
const path = process.getBuiltinModule("node:path");

function makeRecord(overrides: Partial<JobRecord> = {}): JobRecord {
  return {
    id: "rec-1",
    company: "星云示例",
    role: "产品经理",
    salary: "30-40K",
    salaryMin: 30,
    district: "南山",
    address: "科技园",
    stage: "resume_review",
    priority: "P1",
    fundingScale: "B轮",
    recruiter: "林女士",
    resumeVer: "v1.0",
    lastTime: "2026-04-12 10:00",
    lastStatus: "已发送简历",
    history: [],
    strategy: "跟进",
    scriptLabel: "打招呼",
    script: "您好",
    url: "https://example.com/1",
    tags: [],
    ...overrides,
  };
}

describe("domain/filters", () => {
  it("normalizes sub-areas, cities, remote, and fallbacks in classifyDistrict", () => {
    expect(classifyDistrict("科技园")).toBe("南山");
    expect(classifyDistrict("后海")).toBe("南山");
    expect(classifyDistrict("前海")).toBe("南山");
    expect(classifyDistrict("蛇口")).toBe("南山");
    expect(classifyDistrict("粤海街道")).toBe("南山");
    expect(classifyDistrict("车公庙")).toBe("福田");
    expect(classifyDistrict("华强北")).toBe("福田");
    expect(classifyDistrict("西乡")).toBe("宝安");
    expect(classifyDistrict("坂田")).toBe("龙岗");
    expect(classifyDistrict("大运")).toBe("龙岗");
    expect(classifyDistrict("民治")).toBe("龙华");
    expect(classifyDistrict("光明")).toBe("光明");
    expect(classifyDistrict("罗湖")).toBe("罗湖");
    expect(classifyDistrict("盐田")).toBe("盐田");
    expect(classifyDistrict("坪山")).toBe("坪山");
    expect(classifyDistrict("北京")).toBe("北京");
    expect(classifyDistrict("上海")).toBe("上海");
    expect(classifyDistrict("杭州")).toBe("杭州");
    expect(classifyDistrict("广州")).toBe("广州");
    expect(classifyDistrict("成都")).toBe("成都");
    expect(classifyDistrict("苏州")).toBe("苏州");
    expect(classifyDistrict("远程")).toBe("远程");
    expect(classifyDistrict("深圳", "深圳市南山区科技园路")).toBe("南山");
    expect(classifyDistrict("深圳", "Remote 居家办公")).toBe("远程");
    expect(classifyDistrict("东莞", "松山湖")).toBe("东莞");
    expect(classifyDistrict("", "")).toBe("其他");
  });

  it("parses supported date/time formats and returns 0 for non-dates", () => {
    const ref = new Date(2026, 3, 15, 14, 30, 0, 0);

    expect(parseTimeKey("", ref)).toBe(0);
    expect(parseTimeKey("待投递", ref)).toBe(0);
    expect(parseTimeKey("未知", ref)).toBe(0);
    expect(parseTimeKey("2026-02-30", ref)).toBe(0);

    expect(parseTimeKey("2026-04-12", ref)).toBe(
      new Date(2026, 3, 12, 0, 0, 0, 0).getTime()
    );
    expect(parseTimeKey("2026-04-12 09:15", ref)).toBe(
      new Date(2026, 3, 12, 9, 15, 0, 0).getTime()
    );
    expect(parseTimeKey("2026/04/12", ref)).toBe(
      new Date(2026, 3, 12, 0, 0, 0, 0).getTime()
    );
    expect(parseTimeKey("04-12 08:45", ref)).toBe(
      new Date(2026, 3, 12, 8, 45, 0, 0).getTime()
    );
    expect(parseTimeKey("4月12日 18:20", ref)).toBe(
      new Date(2026, 3, 12, 18, 20, 0, 0).getTime()
    );
    expect(parseTimeKey("今天 09:00", ref)).toBe(
      new Date(2026, 3, 15, 9, 0, 0, 0).getTime()
    );
    expect(parseTimeKey("昨天 21:30", ref)).toBe(
      new Date(2026, 3, 14, 21, 30, 0, 0).getTime()
    );
    expect(parseTimeKey("11:05", ref)).toBe(
      new Date(2026, 3, 15, 11, 5, 0, 0).getTime()
    );
    expect(parseTimeKey("刚刚", ref)).toBe(ref.getTime());

    expect(parseTimeKey("刚刚", ref)).toBeGreaterThan(
      parseTimeKey("今天 09:00", ref)
    );
    expect(parseTimeKey("今天 09:00", ref)).toBeGreaterThan(
      parseTimeKey("昨天 21:30", ref)
    );
  });

  it("identifies unread-hot records only outside archive stages", () => {
    expect(
      isUnreadHot(makeRecord({ stage: "action_now", lastStatus: "【未读消息】约沟通" }))
    ).toBe(true);
    expect(
      isUnreadHot(makeRecord({ stage: "interviewing", lastStatus: "【新回复】确认二面" }))
    ).toBe(true);
    expect(
      isUnreadHot(makeRecord({ stage: "read_waiting", lastStatus: "对方发来面试邀请" }))
    ).toBe(true);
    expect(
      isUnreadHot(makeRecord({ stage: "resume_review", tags: ["未读急回"] }))
    ).toBe(true);
    expect(
      isUnreadHot(
        makeRecord({
          stage: "rejected",
          lastStatus: "【未读消息】已关闭",
          tags: ["未读急回"],
        })
      )
    ).toBe(false);
    expect(
      isUnreadHot(makeRecord({ stage: "low_salary_hold", lastStatus: "【新回复】" }))
    ).toBe(false);
    expect(
      isUnreadHot(makeRecord({ stage: "action_now", lastStatus: "已回复等待" }))
    ).toBe(false);
  });

  it("classifies salary tiers and matches salary filters", () => {
    expect(getSalaryTier(45)).toBe("40plus");
    expect(getSalaryTier(40)).toBe("40plus");
    expect(getSalaryTier(39)).toBe("30_39");
    expect(getSalaryTier(30)).toBe("30_39");
    expect(getSalaryTier(29)).toBe("20_29");
    expect(getSalaryTier(20)).toBe("20_29");
    expect(getSalaryTier(19)).toBe("lt20");
    expect(getSalaryTier(1)).toBe("lt20");
    expect(getSalaryTier(0)).toBe("tbd");
    expect(getSalaryTier(-10)).toBe("tbd");
    expect(getSalaryTier(Number.NaN)).toBe("tbd");

    expect(matchesSalary(0, "all")).toBe(true);
    expect(matchesSalary(35, "30_39")).toBe(true);
    expect(matchesSalary(35, "40plus")).toBe(false);
  });

  it("checks default filter state and extracts unique sorted filter options", () => {
    expect(isDefaultFilter({ ...DEFAULT_FILTER })).toBe(true);
    expect(isDefaultFilter({ ...DEFAULT_FILTER, unreadOnly: true })).toBe(false);
    expect(isDefaultFilter({ ...DEFAULT_FILTER, sortDir: "desc" })).toBe(false);

    const options = getFilterOptions([
      makeRecord({ batchTag: "新筛100家", district: "科技园" }),
      makeRecord({ batchTag: "首批跟进", district: "车公庙" }),
      makeRecord({ batchTag: "首批跟进", district: "后海" }),
      makeRecord({ batchTag: "", district: "上海" }),
    ]);

    expect(options.batches).toEqual(["首批跟进", "新筛100家"]);
    expect(options.districts).toEqual(["福田", "南山", "上海"]);
  });

  it("filters across search fields and structured facets", () => {
    const records = [
      makeRecord({
        id: "1",
        company: "星澜AI",
        role: "商业化PM",
        stage: "action_now",
        priority: "P0",
        salaryMin: 42,
        district: "科技园",
        batchTag: "首批跟进",
        sourceType: "BOSS实时在招",
        recruiter: "张先生",
        lastStatus: "【未读消息】发作品集",
        jdSummary: "负责企业级 Agent 定价",
        pitchAngle: "PILOT转ARR",
        tags: ["AI商业化"],
      }),
      makeRecord({
        id: "2",
        company: "海风跨境",
        role: "ERP产品",
        stage: "todo_apply",
        priority: "P1",
        salaryMin: 25,
        district: "坂田",
        batchTag: "新筛100家",
        jdSummary: "",
      }),
      makeRecord({
        id: "3",
        company: "青禾健康",
        role: "运营PM",
        stage: "rejected",
        priority: "P2",
        salaryMin: 15,
        district: "民治",
        batchTag: "历史同步",
      }),
    ];

    expect(
      filterRecords(records, { ...DEFAULT_FILTER, search: "agent" }).map((r) => r.id)
    ).toEqual(["1"]);
    expect(
      filterRecords(records, { ...DEFAULT_FILTER, search: "pilot" }).map((r) => r.id)
    ).toEqual(["1"]);
    expect(
      filterRecords(records, { ...DEFAULT_FILTER, search: "张先生" }).map((r) => r.id)
    ).toEqual(["1"]);
    expect(
      filterRecords(records, { ...DEFAULT_FILTER, search: "ai商业化" }).map((r) => r.id)
    ).toEqual(["1"]);
    expect(
      filterRecords(records, { ...DEFAULT_FILTER, onlyActive: true }).map((r) => r.id)
    ).toEqual(["1"]);
    expect(
      filterRecords(records, { ...DEFAULT_FILTER, unreadOnly: true }).map((r) => r.id)
    ).toEqual(["1"]);
    expect(
      filterRecords(records, { ...DEFAULT_FILTER, backlogOnly: true }).map((r) => r.id)
    ).toEqual(["2"]);
    expect(
      filterRecords(records, { ...DEFAULT_FILTER, hasJdOnly: true }).map((r) => r.id)
    ).toEqual(["1"]);
    expect(
      filterRecords(records, { ...DEFAULT_FILTER, district: "龙岗" }).map((r) => r.id)
    ).toEqual(["2"]);
    expect(
      filterRecords(records, { ...DEFAULT_FILTER, batch: "新筛100家" }).map((r) => r.id)
    ).toEqual(["2"]);
    expect(
      filterRecords(
        [...records, makeRecord({ id: "4", batchTag: "" })],
        { ...DEFAULT_FILTER, batch: "未分组" }
      ).map((r) => r.id)
    ).toEqual(["4"]);
    expect(
      filterRecords(records, { ...DEFAULT_FILTER, priority: "P2" }).map((r) => r.id)
    ).toEqual(["3"]);
    expect(
      filterRecords(records, { ...DEFAULT_FILTER, salary: "40plus" }).map((r) => r.id)
    ).toEqual(["1"]);
  });

  it("sorts without mutating input across priority, time, salary, and company", () => {
    const input = [
      makeRecord({
        id: "p1",
        company: "乙公司",
        priority: "P1",
        lastTime: "2026-04-14 10:00",
        salaryMin: 30,
      }),
      makeRecord({
        id: "p0-cold-low",
        company: "丙公司",
        priority: "P0",
        lastTime: "2026-04-10 10:00",
        salaryMin: 25,
      }),
      makeRecord({
        id: "p0-hot",
        company: "甲公司",
        priority: "P0",
        stage: "action_now",
        lastStatus: "【未读消息】来聊",
        lastTime: "2026-04-11 10:00",
        salaryMin: 35,
      }),
      makeRecord({
        id: "p0-cold-high",
        company: "丁公司",
        priority: "P0",
        lastTime: "2026-04-13 10:00",
        salaryMin: 45,
      }),
    ];
    const originalOrder = input.map((r) => r.id);

    const byPriorityAsc = sortRecords(input, "priority", "asc");
    expect(byPriorityAsc.map((r) => r.id)).toEqual([
      "p0-hot",
      "p0-cold-high",
      "p0-cold-low",
      "p1",
    ]);
    expect(input.map((r) => r.id)).toEqual(originalOrder);

    const byPriorityDesc = sortRecords(input, "priority", "desc");
    expect(byPriorityDesc.map((r) => r.id)).toEqual([
      "p1",
      "p0-cold-low",
      "p0-cold-high",
      "p0-hot",
    ]);

    expect(sortRecords(input, "time", "desc").map((r) => r.id)).toEqual([
      "p1",
      "p0-cold-high",
      "p0-hot",
      "p0-cold-low",
    ]);

    expect(sortRecords(input, "salary", "desc").map((r) => r.id)).toEqual([
      "p0-cold-high",
      "p0-hot",
      "p1",
      "p0-cold-low",
    ]);

    expect(sortRecords(input, "company", "asc").map((r) => r.company)).toEqual([
      "丙公司",
      "丁公司",
      "甲公司",
      "乙公司",
    ]);
  });
});

describe("domain/insights", () => {
  it("computes funnel, active salary average, buckets, and priority-stage matrix", () => {
    const sample = [
      makeRecord({
        id: "1",
        stage: "interviewing",
        priority: "P0",
        salaryMin: 40,
        district: "科技园",
        batchTag: "批次A",
        sourceType: "官网核验",
        lastStatus: "【新回复】约面",
        jdSummary: "有JD",
      }),
      makeRecord({
        id: "2",
        stage: "action_now",
        priority: "P0",
        salaryMin: 30,
        district: "南山",
        batchTag: "批次A",
        sourceType: "BOSS实时在招",
        lastStatus: "【未读消息】发简历",
        jdSummary: "",
      }),
      makeRecord({
        id: "3",
        stage: "resume_review",
        priority: "P1",
        salaryMin: 0,
        district: "福田",
        batchTag: "",
        sourceType: "",
      }),
      makeRecord({
        id: "4",
        stage: "todo_apply",
        priority: "P0",
        salaryMin: 50,
        district: "上海",
        batchTag: "批次B",
        sourceType: "官网核验",
        jdSummary: "有JD2",
      }),
      makeRecord({
        id: "5",
        stage: "rejected",
        priority: "P2",
        salaryMin: 18,
        district: "南山",
        batchTag: "批次B",
        sourceType: "BOSS实时在招",
      }),
    ];

    const summary = computeInsights(sample);

    expect(summary.totalCount).toBe(5);
    expect(summary.activeCount).toBe(3);
    expect(summary.backlogCount).toBe(1);
    expect(summary.archiveCount).toBe(1);
    expect(summary.unreadHotCount).toBe(2);
    expect(summary.interviewingCount).toBe(1);
    expect(summary.actionNowCount).toBe(1);
    expect(summary.withJdCount).toBe(2);
    expect(summary.avgActiveSalaryMin).toBe(35);
    expect(summary.p0ActiveCount).toBe(2);

    expect(summary.funnelCounts.map((b) => b.id)).toEqual(STAGES.map((s) => s.id));
    expect(summary.districtCounts[0]).toMatchObject({ id: "南山", count: 3 });
    expect(summary.salaryTierCounts.map((b) => b.id)).toEqual([
      "40plus",
      "30_39",
      "20_29",
      "lt20",
      "tbd",
    ]);
    expect(summary.salaryTierCounts.map((b) => b.count)).toEqual([2, 1, 0, 1, 1]);
    expect(summary.matrix.map((row) => row.priority)).toEqual([...PRIORITIES]);
    expect(summary.matrix[0]?.total).toBe(3);
    expect(summary.matrix[0]?.byStage.interviewing).toBe(1);
    expect(summary.matrix[0]?.byStage.todo_apply).toBe(1);
  });
});

describe("domain/csv & domain/privacy & domain/validation", () => {
  it("escapes CSV cells according to RFC-4180 and renders full table", () => {
    expect(escapeCsvCell(undefined)).toBe("");
    expect(escapeCsvCell(null)).toBe("");
    expect(escapeCsvCell("plain")).toBe("plain");
    expect(escapeCsvCell(42)).toBe("42");
    expect(escapeCsvCell('a,b"c\nd')).toBe('"a,b""c\nd"');

    const csv = recordsToCsv([
      makeRecord({
        id: "r1",
        company: '星澜, "AI"',
        role: "产品\n专家",
        jdSummary: "负责定价",
        pitchAngle: "切入点",
      }),
    ]);

    const lines = csv.split("\n");
    expect(lines[0]).toBe(
      "id,company,role,stage,priority,salary,salaryMin,district,batchTag,sourceType,lastTime,lastStatus,jdSummary,pitchAngle,strategy,url"
    );
    expect(csv).toContain('"星澜, ""AI"""');
    expect(csv).toContain('"产品\n专家"');
  });

  it("detects generic PII patterns and caller-supplied extra keywords only", () => {
    const warnings = findPrivacyWarnings(
      "联系 13800138000 或 foo.bar@example.org，内部项目ProjectAlpha",
      ["projectalpha", "  "]
    );
    expect(warnings).toEqual([
      { label: "手机号", excerpt: "13800138000" },
      { label: "邮箱地址", excerpt: "foo.bar@example.org" },
      { label: "自定义敏感词", excerpt: "ProjectAlpha" },
    ]);

    expect(findPrivacyWarnings("编号 1380013800012345 并非手机号")).toEqual([]);
  });

  it("normalizes records, validates payloads, and formats round-trippable timestamps", () => {
    expect(() => normalizeJobRecord("bad")).toThrow();
    expect(() => parseDataFilePayload(null)).toThrow();
    expect(() => parseDataFilePayload({ config: {} })).toThrow();
    expect(() => parseDataFilePayload({ records: [], config: "bad" })).toThrow();

    const parsed = parseDataFilePayload({
      records: [
        {
          id: "x1",
          company: "示例公司",
          stage: "invalid_stage",
          priority: "P9",
          salaryMin: -5,
          tags: [" 标签1 ", "", 123],
          checks: { money: true, product: "yes" },
          history: [{ time: "2026-04-10", event: "投递" }, "bad"],
        },
      ],
    });

    expect(parsed.version).toBe(1);
    expect(parsed.config.appTitle).toBe(DEFAULT_WORKSPACE_CONFIG.appTitle);
    expect(parsed.records[0]).toMatchObject({
      id: "x1",
      company: "示例公司",
      stage: "todo_apply",
      priority: "P1",
      salaryMin: 0,
      tags: ["标签1"],
      checks: { money: true },
      history: [{ time: "2026-04-10", event: "投递" }],
    });

    const stamp = formatNowStamp(new Date(2026, 3, 15, 9, 5, 0, 0));
    expect(stamp).toBe("2026-04-15 09:05");
    expect(parseTimeKey(stamp)).toBe(new Date(2026, 3, 15, 9, 5, 0, 0).getTime());
  });

  it("ships 14 valid, privacy-clean anonymized demo records covering all 9 stages", () => {
    const demoPath = path.resolve(process.cwd(), "data/demo.json");
    const rawText = fs.readFileSync(demoPath, "utf8");
    const rawJson: unknown = JSON.parse(rawText);
    const payload = parseDataFilePayload(rawJson);

    expect(payload.records).toHaveLength(14);
    expect(payload.config.battlePlan?.length).toBeGreaterThanOrEqual(3);

    const stageSet = new Set(payload.records.map((r) => r.stage));
    for (const id of STAGE_IDS) {
      expect(stageSet.has(id)).toBe(true);
    }

    const todoCount = payload.records.filter((r) => r.stage === "todo_apply").length;
    expect(todoCount).toBeGreaterThanOrEqual(3);

    const summary = computeInsights(payload.records);
    expect(summary.unreadHotCount).toBeGreaterThan(0);
    expect(summary.salaryTierCounts.every((tier) => tier.count > 0)).toBe(true);

    const prioritySet = new Set(payload.records.map((r) => r.priority));
    expect(prioritySet).toEqual(new Set(PRIORITIES));

    const richInterviews = payload.records.filter(
      (r) => (r.interviewDetails?.length ?? 0) >= 3
    );
    expect(richInterviews.length).toBeGreaterThan(0);

    expect(findPrivacyWarnings(rawText)).toEqual([]);
  });
});

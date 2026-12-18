/**
 * @file src/lib/progress-report/build.test.ts
 * @description
 * buildReport 결과가 설계 시안 숫자와 같고, 모든 칸에 출처가 있는지 검사한다.
 *
 * 초보자 가이드:
 * 1. "모든 칸에 출처" 테스트가 출처 없는 칸이 생기는 것을 막는다 (설계 4.6)
 */

import { describe, expect, it } from "vitest";
import { snapshotFromWbs } from "./baseline";
import { runChecks } from "./checks";
import { buildReport } from "./build";
import { REPORT_FIELDS } from "./fields";
import { inputWeek7 } from "./__fixtures__/input-week7";

/** Cell 이 아니어도 되는 구조용 키 */
const RAW_KEYS = new Set(["projectId", "asOf", "baselineVersion", "key", "areaId", "isTotal", "isSprint", "recommended", "phase", "weeks", "weekEnds", "nextPlanSource"]);

function walk(v: unknown, path: string, bad: string[]) {
  if (v === null || typeof v !== "object") { bad.push(path); return; }
  if (Array.isArray(v)) { v.forEach((x, i) => walk(x, `${path}[${i}]`, bad)); return; }
  const o = v as Record<string, unknown>;
  if ("field" in o && "value" in o) {
    if (!(String(o.field) in REPORT_FIELDS)) bad.push(`${path} (출처 키 ${String(o.field)} 없음)`);
    return;
  }
  for (const [k, x] of Object.entries(o)) if (!RAW_KEYS.has(k)) walk(x, path ? `${path}.${k}` : k, bad);
}

describe("buildReport", () => {
  const m = buildReport(inputWeek7());
  it("간트: 전체 + 대분류 6줄, 시연 개발 · 설비 TAG 협의 판정", () => {
    expect(m.slide1.gantt).toHaveLength(7);
    const g3 = m.slide1.gantt.find((g) => g.label.value === "3. 시연 개발")!;
    expect(g3.plan.value).toBeCloseTo(37.5, 1);
    expect(g3.verdict.value).toBe("OK");
    expect(g3.isSprint).toBe(true);
    expect(m.slide1.gantt.find((g) => g.label.value === "2. 설비 TAG 협의")!.verdict.value).toBe("LATE");
    expect(m.slide1.gantt[0].actual.value).toBeCloseTo(32.4, 1);
  });
  it("D-day 15, 마일스톤 7개 (하루짜리 WBS 6 + 시연 마감)", () => {
    expect(m.meta.dDay.value).toBe(15);
    expect(m.slide1.milestones.map((x) => x.date.value)).toEqual(["2026-11-03", "2026-12-01", "2026-12-24", "2026-12-28", "2027-01-04", "2027-02-01", "2027-02-28"]);
  });
  it("영역별 현황: 설비는 열린 이슈로 지연 위험, 인프라 세부 표시", () => {
    const eq = m.slide1.areas.find((a) => a.name.value === "설비")!;
    expect(eq.verdict.value).toBe("RISK");
    expect(eq.issues.value).toBe("ISS-001");
    expect(m.slide1.areas.find((a) => a.name.value === "인프라")!.subNames.value).toBe("프린터");
    expect(m.slide2.sprintTasks.find((t) => t.code.value === "3.8")!.sub.value).toBe("프린터");
  });
  it("주차별: 7주차 실적은 현재 WBS, 10주차까지", () => {
    expect(m.slide1.chart.weeks).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(m.slide1.chart.actual[6].value).toBeCloseTo(32.4, 1);
    expect(m.slide1.chart.actual[7].value).toBeNull();
  });
  it("이슈 요약 · 차주 계획(WBS 대체)", () => {
    expect(m.slide3.summary.value).toContain("총 1건 (설비 1)");
    expect(m.slide3.issues[0].solutions.find((s) => s.recommended)!.key.value).toBe("B");
    expect(m.slide5.nextPlanSource).toBe("wbs");
    expect(m.slide5.nextPlan.map((x) => x.code.value)).toEqual(["1", "3.5", "3.7"]);
  });
  it("단기 프로젝트 단계: 이름 있는 단계만, 날짜는 설정 값 그대로 (빈 날짜는 null)", () => {
    expect(m.slide1.sprintStages!.map((s) => [s.name.value, s.start.value, s.end.value])).toEqual([["고객 시연", "2026-12-21", "2026-12-24"]]);
    const sprints = [{ wbsId: "w3", deadline: "2026-12-24", stages: [{ name: "분석", start: "2026-12-01", end: "2026-12-05" }, { name: " ", start: "2026-12-06", end: "2026-12-07" }, { name: "설계", start: null, end: null }] }];
    const st = buildReport(inputWeek7({ sprints })).slide1.sprintStages!;
    expect(st.map((s) => [s.name.value, s.start.value, s.end.value])).toEqual([["분석", "2026-12-01", "2026-12-05"], ["설계", null, null]]);
    expect(new Set(st.map((s) => s.key)).size).toBe(2);
  });
  it("모든 칸에 출처가 있다 (출처 없는 값 금지)", () => {
    const bad: string[] = [];
    walk(m, "", bad);
    expect(bad).toEqual([]);
  });
  it("날짜 없는 대분류는 계획 null, 예외 없음", () => {
    const wbs = inputWeek7().wbs.map((w) => (w.id === "w4" ? { ...w, start: null, end: null } : w));
    const g = buildReport(inputWeek7({ wbs })).slide1.gantt.find((x) => x.key === "w4")!;
    expect(g.plan.value).toBeNull();
    expect(g.verdict.value).toBeNull();
  });
});

it("누계는 금요일 기준, 다음 주 작업에는 양쪽 주말만 걸치는 일을 넣지 않는다", () => {
  const input = inputWeek7({ weeklyItems: [] });
  const tasks = ["2026-12-12", "2026-12-14", "2026-12-18", "2026-12-19"].map(day => ({
    ...input.wbs.at(-1)!, id: day, start: day, end: day, progress: 0,
  }));
  const model = buildReport({ ...input, wbs: [...input.wbs, ...tasks] });
  expect(model.slide1.chart.weekEnds.slice(6, 9)).toEqual(["2026-12-11", "2026-12-18", "2026-12-25"]);
  expect(model.slide5.nextPlan.filter(row => row.key.startsWith("2026-")).map(row => row.key).sort())
    .toEqual(["2026-12-14", "2026-12-18"]);
});

it("계획 기준이 있어도 WBS 종료일을 바꾸면 즉시 계획률과 판정에 반영한다", () => {
  const input = structuredClone(inputWeek7({ asOf: "2026-12-18", week: 8, weekStart: "2026-12-14", weekEnd: "2026-12-18" }));
  const task = input.wbs.find(row => row.id === "w31")!;
  Object.assign(task, { start: "2026-12-01", end: "2026-12-11", progress: 85 });
  input.baseline = { version: 6, items: snapshotFromWbs(input.wbs) };
  const before = buildReport(input);
  task.end = "2026-12-19";
  const after = buildReport(input);
  const row = after.slide2.sprintTasks.find(r => r.key === task.id)!;
  expect([row.end.value, row.plan.value, row.actual.value, row.verdict.value]).toEqual(["2026-12-19", 94.7, 85, "RISK"]);
  expect(before.slide2.sprintTasks.find(r => r.key === task.id)?.verdict.value).toBe("LATE");
  expect(input.baseline.items.find(i => i.wbsId === task.id)?.end).toBe("2026-12-11");
  expect(after.slide4.planChanges.at(-1)?.content.value).toContain("2026-12-19");
  expect(runChecks(input).some(check => check.field === "planChange")).toBe(false);
});

it("처음 보고할 때도 별도 계획 기준 확정을 요구하지 않는다", () => {
  expect(runChecks(inputWeek7()).some(check => check.field === "plan")).toBe(false);
});

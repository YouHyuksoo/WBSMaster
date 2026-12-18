/**
 * @file src/lib/progress-report/regenerate.test.ts
 * @description 확정본을 재생성할 때 일정과 실적의 출처를 검사한다.
 * 초보자 가이드:
 * 1. 확정한 다음 고객 시연을 뒤로 옮기고 WBS 실적을 바꾼 경우다.
 * 2. 두 방식 모두 원본과 이전 확정본 객체를 직접 수정하지 않는다.
 */
import { describe, expect, it } from "vitest";
import { inputWeek7 } from "./__fixtures__/input-week7";
import { snapshotFromWbs } from "./baseline";
import { buildReport } from "./build";
import { regenerate } from "./regenerate";

function setup() {
  const input = structuredClone(inputWeek7({ asOf: "2026-12-13", weekEnd: "2026-12-13" }));
  const task = input.wbs.find(w => w.id === "w311")!;
  Object.assign(task, { start: "2026-12-08", end: "2026-12-11" });
  const tag = input.wbs.find(w => w.id === "w2")!;
  tag.progress = 100;
  input.baseline = { version: 2, items: snapshotFromWbs(input.wbs) };
  const saved = buildReport(input);
  Object.assign(task, { start: "2026-12-23", end: "2026-12-23", progress: 0 });
  tag.progress = 48;
  input.weekActuals[1].value = 88;
  return { input, saved };
}

describe("확정본 재생성", () => {
  it("일정만 바꾸면 작업 · 영역 · 대분류 · 누계 실적과 보고 내용을 유지한다", () => {
    const { input, saved } = setup();
    const { model, diff } = regenerate(input, saved, "schedule", "일정 조정");
    expect(diff.map(d => d.code)).toEqual(["3.11"]);
    expect(model.meta.baselineVersion).toBe(3);
    expect(model.slide4.planChanges[0].reason.value).toBe("일정 조정");
    const task = model.slide2.sprintTasks.find(t => t.key === "w311")!;
    expect([task.end.value, task.plan.value, task.actual.value, task.verdict.value]).toEqual(["2026-12-23", 0, 20, "OK"]);
    expect(model.slide1.milestones.some(x => x.key === task.key)).toBe(true);
    expect(model.slide1.gantt.map(g => g.actual)).toEqual(saved.slide1.gantt.map(g => g.actual));
    expect(model.slide1.areas.map(a => a.actual)).toEqual(saved.slide1.areas.map(a => a.actual));
    expect(model.slide1.areas.find(a => a.areaId === "fn")!.plan.value).toBeLessThan(50);
    expect(model.slide1.chart.actual).toEqual(saved.slide1.chart.actual);
    expect(model.slide3).toEqual(saved.slide3);
    expect(model.slide5).toEqual(saved.slide5);
    expect(input.baseline!.version).toBe(2);
    expect(saved.slide2.sprintTasks.find(t => t.key === task.key)!.plan.value).toBe(100);
  });
  it("현재 실적을 선택하면 현재 주 누계와 판정을 갱신한다", () => {
    const { input, saved } = setup();
    const { model } = regenerate(input, saved, "actuals", "일정 조정");
    expect(model.slide2.sprintTasks.find(t => t.key === "w311")!.actual.value).toBe(0);
    expect(model.slide1.gantt.find(g => g.key === "w2")!.verdict.value).toBe("LATE");
    expect(model.slide1.chart.actual[6].value).toBe(model.slide1.gantt[0].actual.value);
    expect(model.slide1.chart.actual[1]).toEqual(saved.slide1.chart.actual[1]);
    expect(model.slide1.chart.rate[6]).not.toEqual(saved.slide1.chart.rate[6]);
  });
  it("일정이 이미 반영됐으면 기준을 다시 만들지 않는다", () => {
    const { input, saved } = setup();
    input.baseline!.items = snapshotFromWbs(input.wbs);
    const result = regenerate(input, saved, "schedule", "");
    expect(result.diff).toEqual([]);
    expect(result.model.meta.baselineVersion).toBe(2);
    expect(result.model.slide2.sprintTasks.find(t => t.key === "w311")!.end.value).toBe("2026-12-23");
  });
  it("확정 실적을 연결할 수 없거나 확정 막음이 있으면 중단한다", () => {
    const { input, saved } = setup();
    saved.slide2.sprintTasks.pop();
    expect(() => regenerate(input, saved, "schedule", "수정")).toThrow(/작업/);
    input.setting!.title = "";
    expect(() => regenerate(input, saved, "actuals", "수정")).toThrow(/제목/);
  });
});

it("기존 일요일 확정본은 일정 재생성 때도 날짜와 실적을 보존하고 주차 이동은 거부한다", () => {
  const { input, saved } = setup();
  input.weekEnd = "2026-12-11";
  const { model } = regenerate(input, saved, "schedule", "일정 반영");
  expect(model.meta.weekRange).toEqual(saved.meta.weekRange);
  expect(model.meta.asOf).toBe("2026-12-13");
  expect(model.slide1.chart.weekEnds).toEqual(saved.slide1.chart.weekEnds);
  expect(model.slide1.chart.actual).toEqual(saved.slide1.chart.actual);
  expect(() => regenerate({ ...input, weekStart: "2026-12-14" }, saved, "schedule", "")).toThrow(/기간/);
});

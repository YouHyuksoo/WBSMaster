/**
 * @file src/lib/progress-report/calc.test.ts
 * @description
 * 계획 % · 판정 · 가중 진도 · 주차 계획 · 영역 요약 계산을 검사한다.
 *
 * 초보자 가이드:
 * 1. 기대값은 설계 5장과 시안 v8 숫자
 */

import { describe, expect, it } from "vitest";
import { areaSummary, planPct, verdict, weeklyPlanSeries, weighted } from "./calc";

describe("planPct", () => {
  it("달력 일수 비례", () => {
    expect(planPct("2026-12-01", "2026-12-24", "2026-12-09")).toBeCloseTo(37.5, 1);
    expect(planPct("2026-12-01", "2026-12-24", "2026-11-30")).toBe(0);
    expect(planPct("2026-12-01", "2026-12-24", "2026-12-24")).toBe(100);
    expect(planPct("2026-12-01", "2026-12-24", "2026-12-25")).toBe(100);
  });
  it("날짜가 없으면 null", () => {
    expect(planPct(null, "2026-12-24", "2026-12-09")).toBeNull();
  });
});

describe("verdict", () => {
  it("종료일 지남 & 100 미만은 지연", () => {
    expect(verdict(100, 48, "2026-12-04", "2026-12-09")).toBe("LATE");
  });
  it("차이 경계", () => {
    expect(verdict(38, 43, "2026-12-24", "2026-12-09")).toBe("OK");
    expect(verdict(50, 45, "2026-12-31", "2026-12-09")).toBe("OK");
    expect(verdict(50, 44.9, "2026-12-31", "2026-12-09")).toBe("RISK");
    expect(verdict(50, 35, "2026-12-31", "2026-12-09")).toBe("RISK");
    expect(verdict(50, 34.9, "2026-12-31", "2026-12-09")).toBe("LATE");
  });
  it("값이 없으면 null", () => {
    expect(verdict(null, 10, "2026-12-31", "2026-12-09")).toBeNull();
  });
});

describe("weighted", () => {
  it("가중 평균, 가중치 합 0 이면 null", () => {
    expect(weighted([{ weight: 20, value: 75 }, { weight: 80, value: 0 }])).toBe(15);
    expect(weighted([{ weight: 0, value: 50 }])).toBeNull();
    expect(weighted([{ weight: 10, value: null }])).toBeNull();
  });
});

describe("weeklyPlanSeries", () => {
  it("주 끝(일요일)마다 가중 누계 계획", () => {
    const items = [
      { wbsId: "a", code: "1", name: "A", level: 1, parentId: null, start: "2026-11-02", end: "2026-11-15", weight: 50 },
      { wbsId: "b", code: "2", name: "B", level: 1, parentId: null, start: "2026-11-16", end: "2026-11-29", weight: 50 },
    ];
    expect(weeklyPlanSeries(items, ["2026-11-08", "2026-11-15", "2026-11-29"])).toEqual([25, 50, 100]);
  });
});

describe("areaSummary", () => {
  it("열린 이슈가 있으면 최소 지연 위험, 단순 평균", () => {
    const r = areaSummary(
      [
        { areaId: "eq", plan: 0, actual: 30, end: "2026-12-16" },
        { areaId: "fn", plan: 10, actual: 20, end: "2026-12-16" },
        { areaId: "fn", plan: 0, actual: 30, end: "2026-12-18" },
      ],
      ["eq"],
      "2026-12-09",
    );
    expect(r.get("eq")).toMatchObject({ count: 1, plan: 0, actual: 30, verdict: "RISK" });
    expect(r.get("fn")).toMatchObject({ count: 2, plan: 5, actual: 25, verdict: "OK" });
  });
  it("종료 지난 미완료 작업이 있으면 지연", () => {
    const r = areaSummary([{ areaId: "x", plan: 100, actual: 95, end: "2026-12-04" }], [], "2026-12-09");
    expect(r.get("x")?.verdict).toBe("LATE");
  });
});

/**
 * @file src/lib/progress-report/checks.test.ts
 * @description
 * 빈 칸 점검 등급 · 바로가기를 검사한다.
 *
 * 초보자 가이드:
 * 1. BLOCK 은 확정을 막는다
 */

import { describe, expect, it } from "vitest";
import { runChecks } from "./checks";
import { inputWeek7 } from "./__fixtures__/input-week7";

const blocks = (cs: ReturnType<typeof runChecks>) => cs.filter((c) => c.level === "BLOCK");

describe("runChecks", () => {
  it("시안 입력은 확정 막음이 없다", () => {
    expect(blocks(runChecks(inputWeek7()))).toEqual([]);
  });
  it("주간보고 미제출 여부로 경고를 만들지 않는다", () => {
    const input = { ...inputWeek7(), members: [{ userId: "a", name: "담당자", submitted: false }] };
    expect(runChecks(input).filter(check => check.field === "thisWeek")).toEqual([]);
  });
  it("제목 없음 → BLOCK title", () => {
    const base = inputWeek7();
    const cs = runChecks({ ...base, setting: { ...base.setting!, title: " " } });
    expect(blocks(cs).map((c) => c.field)).toEqual(["title"]);
  });
  it("가중치 합 90 → BLOCK wbs.l1", () => {
    const wbs = inputWeek7().wbs.map((w) => (w.id === "w6" ? { ...w, weight: 0 } : w));
    expect(blocks(runChecks(inputWeek7({ wbs }))).some((c) => c.message.includes("95"))).toBe(true);
  });
  it("영역 없는 이슈 → BLOCK + 그 이슈로 가는 바로가기", () => {
    const base = inputWeek7();
    const cs = runChecks({ ...base, issues: [{ ...base.issues[0], areaId: null }] });
    expect(blocks(cs)).toEqual([expect.objectContaining({ field: "issue.ext", href: "/dashboard/issues?id=i1" })]);
  });
  it("대분류 종료일 없음 → BLOCK", () => {
    const wbs = inputWeek7().wbs.map((w) => (w.id === "w4" ? { ...w, end: null } : w));
    expect(blocks(runChecks(inputWeek7({ wbs }))).map((c) => c.field)).toEqual(["wbs.l1"]);
  });
  it("로고 없음 · 영역 없는 작업 · 실적 빈 주차는 WARN", () => {
    const base = inputWeek7();
    const cs = runChecks({ ...base, setting: { ...base.setting!, logoPath: null }, wbsAreas: {}, weekActuals: [] });
    expect(blocks(cs)).toEqual([]);
    expect(cs.map((c) => c.field)).toEqual(expect.arrayContaining(["logo", "wbsArea", "weeklyActual"]));
  });
  it("날짜 없는 단기 프로젝트 단계 → WARN sprint (확정은 막지 않는다)", () => {
    expect(runChecks(inputWeek7()).some((c) => c.message.includes("단계 띠"))).toBe(false);
    const sprints = [{ wbsId: "w3", deadline: "2026-12-24", stages: [{ name: "분석", start: "2026-12-01", end: null }, { name: "시연", start: "2026-12-21", end: "2026-12-24" }] }];
    const cs = runChecks(inputWeek7({ sprints }));
    expect(blocks(cs)).toEqual([]);
    const w = cs.find((c) => c.message.includes("단계 띠"))!;
    expect(w).toEqual(expect.objectContaining({ level: "WARN", field: "sprint" }));
    expect(w.message).toContain("1개(분석)");
  });
  it("1주차 이전 주도 예외 없이 WARN", () => {
    expect(() => runChecks(inputWeek7({ week: 0, weekStart: "2026-10-19", weekEnd: "2026-10-25" }))).not.toThrow();
  });
  it("긴 목록은 앞 10개 + 외 n개 (회귀: 작업 코드 202개가 한 문장에)", () => {
    const base = inputWeek7();
    const extra = Array.from({ length: 30 }, (_, k) => ({ ...base.wbs.find((w) => w.id === "w31")!, id: `x${k}`, code: `3.9.${k}` }));
    const cs = runChecks({ ...base, wbs: [...base.wbs, ...extra], wbsAreas: {} });
    const msg = cs.find((c) => c.field === "wbsArea")!.message;
    expect(msg).toMatch(/외 \d+개/);
    expect(msg.split(", ").length).toBeLessThanOrEqual(10);
  });
  it("마일스톤이 12개 넘으면 WARN milestone", () => {
    const base = inputWeek7();
    const one = Array.from({ length: 13 }, (_, k) => ({ ...base.wbs.find((w) => w.id === "w621")!, id: `m${k}`, code: `6.9.${k}` }));
    expect(runChecks({ ...base, wbs: [...base.wbs, ...one] }).some((c) => c.field === "milestone" && c.level === "WARN")).toBe(true);
    expect(runChecks(base).some((c) => c.field === "milestone")).toBe(false);
  });
});

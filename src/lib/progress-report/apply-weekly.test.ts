/**
 * @file src/lib/progress-report/apply-weekly.test.ts
 * @description
 * 주간 업무보고 제출 → WBS 진척 반영을 검사한다 (prisma 는 메모리 mock).
 *
 * 초보자 가이드:
 * 1. 같은 WBS 를 두 사람이 제출하면 마지막 값 + 기록 2건
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  items: {} as Record<string, { linkedWbsId: string; progress: number; resultState?: string }[]>,
  wbs: {} as Record<string, { id: string; projectId: string; parentId: string | null; progress: number; actualStartDate: Date | null; actualEndDate?: Date | null }>,
  parents: [] as string[],
  logs: [] as { wbsId: string; userId: string; beforeProgress: number; afterProgress: number }[],
}));
vi.mock("@/lib/prisma", () => {
  const tx = {
    wbsItem: {
      findFirst: async ({ where }: { where: { id: string; projectId: string } }) => (db.wbs[where.id]?.projectId === where.projectId ? db.wbs[where.id] : null),
      update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => Object.assign(db.wbs[where.id], data),
    },
    weeklyReport: { findUnique: async () => ({ projectId: "p1" }) },
    weeklyReportItem: { findMany: async ({ where }: { where: { reportId: string } }) => db.items[where.reportId] ?? [] },
    wbsProgressLog: { create: async ({ data }: { data: (typeof db.logs)[number] }) => db.logs.push(data) },
  };
  return {
    prisma: {
      $transaction: async (fn: (t: typeof tx) => unknown) => fn(tx),
    },
  };
});

vi.mock("@/lib/services/wbsService", () => ({ updateParentProgress: async (id: string) => { db.parents.push(id); } }));

import { applyWeeklyReportToWbs } from "./apply-weekly";

describe("applyWeeklyReportToWbs", () => {
  beforeEach(() => {
    db.wbs = { w1: { id: "w1", projectId: "p1", parentId: "w0", progress: 50, actualStartDate: null }, other: { id: "other", projectId: "p2", parentId: null, progress: 10, actualStartDate: null } };
    db.parents = [];
    db.logs = [];
    db.items = { rA: [{ linkedWbsId: "w1", progress: 60 }], rB: [{ linkedWbsId: "w1", progress: 70 }], rDone: [{ linkedWbsId: "w1", progress: 100 }], rSame: [{ linkedWbsId: "w1", progress: 50 }], rOther: [{ linkedWbsId: "other", progress: 90 }] };
  });
  it("이월된 확인 필요와 진척률 미입력 보류가 기존 누적 실적을 덮지 않는다", async () => {
    db.items.pending = ["UNREPORTED", "HOLD"].map(resultState => ({ linkedWbsId: "w1", progress: 0, resultState }));
    expect(await applyWeeklyReportToWbs("pending", "uA")).toEqual({ updated: 0 });
    expect(db.wbs.w1.progress).toBe(50);
    expect(db.logs).toHaveLength(0);
  });
  it("진척 반영 + 기록 + 실제 시작일", async () => {
    const now = new Date("2026-12-11T09:00:00Z");
    expect(await applyWeeklyReportToWbs("rA", "uA", now)).toEqual({ updated: 1 });
    expect(db.wbs.w1).toMatchObject({ progress: 60, actualStartDate: now });
    expect(db.logs).toEqual([{ wbsId: "w1", userId: "uA", reportId: "rA", beforeProgress: 50, afterProgress: 60 }]);
  });
  it("두 사람이 다른 값 → 마지막 제출 값, 기록 2건", async () => {
    await applyWeeklyReportToWbs("rA", "uA");
    await applyWeeklyReportToWbs("rB", "uB");
    expect(db.wbs.w1.progress).toBe(70);
    expect(db.logs.map((l) => [l.userId, l.afterProgress])).toEqual([["uA", 60], ["uB", 70]]);
  });
  it("100 이면 실제 종료일, 같은 값은 기록 없음", async () => {
    await applyWeeklyReportToWbs("rSame", "u");
    expect(db.logs).toEqual([]);
    const now = new Date("2026-12-12T00:00:00Z");
    await applyWeeklyReportToWbs("rDone", "u", now);
    expect(db.wbs.w1.actualEndDate).toEqual(now);
  });
  it("상위 WBS 진척을 다시 계산한다 (회귀: 말단만 오르고 대분류가 그대로)", async () => {
    await applyWeeklyReportToWbs("rA", "uA");
    expect(db.parents).toEqual(["w0"]);
  });
  it("다른 프로젝트 WBS 는 바꾸지 않는다 (회귀: 다른 프로젝트 WBS id 를 연결하면 바뀌었다)", async () => {
    expect(await applyWeeklyReportToWbs("rOther", "u")).toEqual({ updated: 0 });
    expect(db.wbs.other.progress).toBe(10);
  });
});

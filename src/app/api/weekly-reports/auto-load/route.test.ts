/**
 * @file src/app/api/weekly-reports/auto-load/route.test.ts
 * @description 주간 업무 자동 조회의 프로젝트 주차와 완료 시각 범위를 검사한다.
 * 초보자 가이드:
 * 1. 실제 데이터베이스 대신 조회 조건만 확인한다.
 */
import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const db = vi.hoisted(() => ({
  project: { findUnique: vi.fn() },
  weeklyReport: { findFirst: vi.fn() },
  task: { findMany: vi.fn().mockResolvedValue([]) },
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/auth", () => ({
  requireAuth: async () => ({ user: { id: "u" } }), assertProjectAccess: async () => null,
}));

describe("완료 업무 자동 불러오기", () => {
  it("행성오창과 같은 일요일 시작 프로젝트의 8주차를 연간 8주차와 구분한다", async () => {
    db.project.findUnique.mockResolvedValue({ startDate: new Date("2026-11-01") });
    const res = await GET(new NextRequest("http://localhost/api/weekly-reports/auto-load?projectId=p&year=2026&weekNumber=8"));
    expect(res.status).toBe(200);
    expect(db.weeklyReport.findFirst.mock.calls.at(-1)?.[0].where).toEqual({
      projectId: "p", userId: "u", weekNumber: 7,
    });
    expect(db.task.findMany.mock.calls.at(-1)?.[0].where.completedAt).toEqual({
      gte: new Date("2026-12-14T00:00:00+09:00"), lte: new Date("2026-12-18T23:59:59.999+09:00"),
    });
  });

  it("프로젝트 첫 주에 직전 연도 보고서를 섞지 않는다", async () => {
    db.weeklyReport.findFirst.mockClear();
    db.project.findUnique.mockResolvedValue({ startDate: new Date("2026-11-01") });
    const res = await GET(new NextRequest("http://localhost/api/weekly-reports/auto-load?projectId=p&year=2026&weekNumber=1"));
    expect(res.status).toBe(200);
    expect(db.weeklyReport.findFirst).not.toHaveBeenCalled();
  });

  it("시작일 없는 프로젝트의 달력 1주차는 전년도 마지막 달력 주차를 조회한다", async () => {
    db.project.findUnique.mockResolvedValue({ startDate: null });
    const res = await GET(new NextRequest("http://localhost/api/weekly-reports/auto-load?projectId=p&year=2027&weekNumber=1"));
    expect(res.status).toBe(200);
    expect(db.weeklyReport.findFirst.mock.calls.at(-1)?.[0].where).toMatchObject({ year: 2026, weekNumber: 53 });
  });
});

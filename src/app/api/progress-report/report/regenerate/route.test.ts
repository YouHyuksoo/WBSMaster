/**
 * @file src/app/api/progress-report/report/regenerate/route.test.ts
 * @description 재생성 권한, 변경 전 확인, 계획 기준과 확정본 저장을 검사한다.
 * 초보자 가이드:
 * 1. 가짜 프로젝트와 트랜잭션으로 실제 데이터 변경 없이 검사한다.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";
import { buildReport } from "@/lib/progress-report/build";
import { inputWeek7 } from "@/lib/progress-report/__fixtures__/input-week7";
import { snapshotFromWbs } from "@/lib/progress-report/baseline";
import { POST } from "./route";

const mock = vi.hoisted(() => ({
  pm: vi.fn(), input: vi.fn(), snap: vi.fn(), update: vi.fn(), create: vi.fn(), current: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ requireAuth: async () => ({ user: { id: "pm" } }), assertProjectAccess: async () => null }));
vi.mock("@/lib/progress-report/access", () => ({ assertPm: mock.pm }));
vi.mock("@/lib/progress-report/collect", () => ({ collectReportInput: mock.input, projectWeekOf: mock.current }));
vi.mock("@/lib/prisma", () => ({
  prisma: { $transaction: async (run: (db: object) => unknown) => run({
    progressReportSnapshot: { findUnique: mock.snap, updateMany: mock.update },
    progressBaseline: { create: mock.create },
  }) },
}));
const confirmedAt = "2026-12-14T00:00:00.000Z";
const send = (extra = {}) => POST(new NextRequest(new URL("http://x/api/progress-report/report/regenerate?projectId=p1"), {
  method: "POST", body: JSON.stringify({ week: 7, confirmedAt, mode: "schedule", ...extra }),
}));

describe("재생성 요청", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mock.current.mockReturnValue(8);
    const input = structuredClone(inputWeek7());
    input.baseline = { version: 1, items: snapshotFromWbs(input.wbs) };
    mock.snap.mockResolvedValue({ id: "snap", confirmedAt: new Date(confirmedAt), model: buildReport(input) });
    input.wbs.find(w => w.id === "w311")!.end = "2026-12-23";
    mock.input.mockResolvedValue(input);
    mock.update.mockResolvedValue({ count: 1 });
  });

  it("미리보기는 쓰지 않고 사유가 있는 저장에서만 같은 주차를 갱신한다", async () => {
    const { revision, dates } = await (await send()).json();
    expect(dates).toHaveLength(1);
    expect((await send({ revision })).status).toBe(409);
    expect(mock.create).not.toHaveBeenCalled();
    expect(mock.update).not.toHaveBeenCalled();
    expect((await send({ revision, reason: "고객 시연일 변경" })).status).toBe(200);
    expect(mock.create.mock.calls[0][0].data.version).toBe(2);
    expect(mock.update.mock.calls[0][0].where).toMatchObject({ id: "snap", projectId: "p1", weekNumber: 7 });
  });
  it("권한이 없거나 요청 값이 잘못되면 확정본을 읽지 않는다", async () => {
    mock.pm.mockResolvedValueOnce(NextResponse.json({}, { status: 403 }));
    expect((await send()).status).toBe(403);
    expect((await send({ mode: "x" })).status).toBe(400);
    expect((await send({ week: 0 })).status).toBe(400);
    expect(mock.snap).not.toHaveBeenCalled();
  });
  it("미리보기 이후 변경, 확정 취소, 이전 주차는 저장하지 않는다", async () => {
    const { revision } = await (await send()).json();
    const input = await mock.input();
    input.wbs[0].end = "2026-12-30";
    expect((await send({ revision, reason: "조정" })).status).toBe(409);
    mock.snap.mockResolvedValueOnce(null);
    expect((await send()).status).toBe(409);
    mock.current.mockReturnValue(9);
    expect((await send()).status).toBe(409);
    expect(mock.update).not.toHaveBeenCalled();
    expect(mock.create).not.toHaveBeenCalled();
  });
});

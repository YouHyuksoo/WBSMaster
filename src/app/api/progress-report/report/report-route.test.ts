/**
 * @file src/app/api/progress-report/report/report-route.test.ts
 * @description
 * 보고서 생성 · 확정 API 의 역할별 동작을 검사한다 (DB · 데이터 모으기는 mock).
 *
 * 초보자 가이드:
 * 1. 고객사: 초안 404, 확정본 200 (채울 것 없음)
 * 2. 확정: BLOCK 있으면 409, 3주 전 주차는 400
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { snapshotFromWbs } from "@/lib/progress-report/baseline";
import { inputWeek7 } from "@/lib/progress-report/__fixtures__/input-week7";

const st = vi.hoisted(() => ({ role: "PM" as "PM" | "MEMBER" | "CUSTOMER", snap: null as null | Record<string, unknown>, input: null as unknown, saved: 0, plans: vi.fn(), snapshots: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAuth: async () => ({ user: { id: "u1", email: "a@b.c", role: "USER" }, error: null }), assertProjectAccess: async () => null }));
vi.mock("@/lib/progress-report/access", async () => {
  const { NextResponse } = await import("next/server");
  return { getProgressRole: async () => st.role, assertPm: async () => (st.role === "PM" ? null : NextResponse.json({ error: "x" }, { status: 403 })) };
});
vi.mock("@/lib/progress-report/report-week", () => ({
  currentProjectWeek: async () => 7,
  weekBounds: async () => ({ current: 7, last: 18 }),
  inBounds: (w: number, b: { last: number | null }) => w >= 1 && b.last !== null && w <= b.last,
  parseWeek: (v: string | null) => (v ? Number(v) : null),
}));
vi.mock("@/lib/progress-report/collect", () => ({ collectReportInput: async () => st.input }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: async function<T>(fn: (tx: unknown) => Promise<T>) { return fn(this); },
    progressBaseline: { create: st.plans },
    progressReportSnapshot: {
      findUnique: async () => st.snap, findMany: async () => (st.snap ? [{ weekNumber: 7 }] : []),
      upsert: async (args: unknown) => { st.saved++; st.snapshots(args); }, deleteMany: async () => ({}),
    },
    user: { findUnique: async () => ({ name: "PM" }) },
  },
}));

import { GET } from "./route";
import { DELETE, POST } from "./confirm/route";

const req = (url: string, init?: RequestInit) => new NextRequest(new URL(url, "http://x"), init as never);

describe("report API", () => {
  beforeEach(() => { st.role = "PM"; st.snap = null; st.input = inputWeek7(); st.saved = 0; st.plans.mockClear(); st.snapshots.mockClear(); });
  it("고객사: 초안은 404", async () => {
    st.role = "CUSTOMER";
    const r = await GET(req("/api/progress-report/report?projectId=p1&week=7"));
    expect(r.status).toBe(404);
  });
  it("고객사: 확정본은 200, 채울 것 없음", async () => {
    st.role = "CUSTOMER"; st.snap = { model: { meta: {} }, confirmedAt: new Date(), confirmedById: "u2" };
    const j = await (await GET(req("/api/progress-report/report?projectId=p1&week=7"))).json();
    expect(j.checks).toEqual([]);
    expect(j.confirmed.by).toBe("PM");
  });
  it("PM: 초안 + 채울 것 (주차를 안 주면 이번 주 월요일 보고분 = 지난 주차)", async () => {
    const j = await (await GET(req("/api/progress-report/report?projectId=p1"))).json();
    expect(j.week).toBe(6);
    expect(j.currentWeek).toBe(7);
    expect(j.model.slide1.gantt).toHaveLength(7);
    expect(Array.isArray(j.checks)).toBe(true);
  });
  it("초안은 WBS를 즉시 반영하고 확정 시 변경 이력과 같은 기준을 저장한다", async () => {
    const input = structuredClone(inputWeek7());
    input.baseline = { version: 6, items: snapshotFromWbs(input.wbs) };
    input.wbs.find(w => w.id === "w31")!.end = "2026-12-19";
    st.input = input;
    const draft = await (await GET(req("/api/progress-report/report?projectId=p1&week=7"))).json();
    expect(draft.model.meta.baselineVersion).toBe(7);
    expect(st.plans).not.toHaveBeenCalled();
    const confirm = () => POST(req("/api/progress-report/report/confirm?projectId=p1", { method: "POST", body: JSON.stringify({ week: 7 }) }));
    expect((await confirm()).status).toBe(200);
    expect(st.plans.mock.calls[0][0].data).toMatchObject({ version: 7, diff: [{ kind: "DATE", code: "3.1" }] });
    expect(st.snapshots.mock.calls[0][0].create.model).toEqual(draft.model);
    input.baseline = { version: 7, items: snapshotFromWbs(input.wbs) };
    expect((await confirm()).status).toBe(200);
    expect(st.plans).toHaveBeenCalledTimes(1);
  });
  it("확정: BLOCK 있으면 409, 저장 안 함", async () => {
    const base = inputWeek7();
    st.input = { ...base, setting: { ...base.setting!, title: null } };
    const r = await POST(req("/api/progress-report/report/confirm?projectId=p1", { method: "POST", body: JSON.stringify({ week: 7 }) }));
    expect(r.status).toBe(409);
    expect(st.saved).toBe(0);
    expect(st.plans).not.toHaveBeenCalled();
  });
  it("확정: 3주 전은 400, 이번 주는 저장", async () => {
    expect((await POST(req("/api/progress-report/report/confirm?projectId=p1", { method: "POST", body: JSON.stringify({ week: 4 }) }))).status).toBe(400);
    expect((await POST(req("/api/progress-report/report/confirm?projectId=p1", { method: "POST", body: JSON.stringify({ week: 7 }) }))).status).toBe(200);
    expect(st.saved).toBe(1);
  });
  it("범위 밖 주차는 400 (회귀: 아주 큰 주차로 서버를 붙잡을 수 있었다)", async () => {
    expect((await GET(req("/api/progress-report/report?projectId=p1&week=2000000"))).status).toBe(400);
    expect((await GET(req("/api/progress-report/report?projectId=p1&week=0"))).status).toBe(400);
  });
  it("확정 취소는 이번 주 · 지난주만", async () => {
    expect((await DELETE(req("/api/progress-report/report/confirm?projectId=p1&week=3", { method: "DELETE" }))).status).toBe(400);
    expect((await DELETE(req("/api/progress-report/report/confirm?projectId=p1&week=6", { method: "DELETE" }))).status).toBe(200);
  });
  it("멤버는 확정 못 함", async () => {
    st.role = "MEMBER";
    expect((await POST(req("/api/progress-report/report/confirm?projectId=p1", { method: "POST", body: JSON.stringify({ week: 7 }) }))).status).toBe(403);
  });
});

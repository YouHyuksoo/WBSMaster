/**
 * @file src/app/api/weekly-reports/[id]/items/result-state.test.ts
 * @description 주간보고 이월 시 접근 범위와 상태 저장을 점검한다.
 * 초보자 가이드:
 * 1. 조회와 저장은 모의 데이터만 쓰고 실제 API 요청을 처리한다.
 */
import { NextRequest } from "next/server";
import { beforeEach, expect, it, vi } from "vitest";
import { POST } from "./route";
import { PATCH } from "./[itemId]/route";

const items = vi.hoisted(() => ({ findFirst: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: {
  project: { findUnique: async () => ({ startDate: new Date("2026-11-01") }) },
  weeklyReport: { findUnique: async () => ({ userId: "u", projectId: "p", weekNumber: 8, year: 2026 }) },
  weeklyReportItem: items,
} }));
vi.mock("@/lib/auth", () => ({ requireAuth: async () => ({ user: { id: "u" } }), assertProjectAccess: async () => null }));

const params = Promise.resolve({ id: "r8", itemId: "i" });
const request = (body: object, method = "POST") =>
  new NextRequest("http://localhost/api/weekly-reports/r8/items", { method, body: JSON.stringify(body) });
const carry = { type: "PREVIOUS_RESULT", category: "OTHER", title: "계획", sourcePlanId: "plan", resultState: "UNREPORTED" };

beforeEach(() => {
  vi.resetAllMocks();
  items.create.mockImplementation(({ data }) => data);
  items.update.mockImplementation(({ data }) => data);
});

it("본인·같은 프로젝트의 7주차 계획만 8주차로 한 번 이월한다", async () => {
  items.findFirst.mockResolvedValueOnce({ id: "plan" });
  const res = await POST(request(carry), { params });
  expect(res.status).toBe(201);
  expect(await res.json()).toMatchObject({ ...carry, progress: 0, isCompleted: false });
  expect(items.findFirst.mock.calls[0][0].where).toMatchObject({
    id: "plan", type: "NEXT_PLAN", report: { userId: "u", projectId: "p", weekNumber: 7 },
  });
  items.findFirst.mockResolvedValueOnce({ id: "plan" });
  items.findUnique.mockResolvedValueOnce({ id: "i", resultState: "HOLD" });
  expect(await (await POST(request(carry), { params })).json()).toEqual({ id: "i", resultState: "HOLD" });
  expect(items.create).toHaveBeenCalledTimes(1);
});

it("다른 주차 또는 다른 사람의 계획은 저장하지 않는다", async () => {
  expect((await POST(request(carry), { params })).status).toBe(400);
  expect(items.create).not.toHaveBeenCalled();
});

it("진행중을 진척과 구별하고 잘못된 상태는 거부한다", async () => {
  items.findUnique.mockResolvedValue({ ...carry, reportId: "r8", progress: 0 });
  const res = await PATCH(request({ resultState: "IN_PROGRESS", progress: 70 }, "PATCH"), { params });
  expect(await res.json()).toMatchObject({ resultState: "IN_PROGRESS", progress: 70, isCompleted: false });
  expect((await PATCH(request({ resultState: "UNKNOWN" }, "PATCH"), { params })).status).toBe(400);
  expect(items.update).toHaveBeenCalledTimes(1);
});

/**
 * @file src/lib/progress-report/report-week.test.ts
 * @description
 * 볼 수 있는 주차 범위(weekBounds · inBounds)를 검사한다 (prisma 는 mock).
 *
 * 초보자 가이드:
 * 1. 시작 전 프로젝트도 1주차는 볼 수 있어야 한다
 */

import { describe, expect, it, vi } from "vitest";

const proj = vi.hoisted(() => ({ value: null as null | { startDate: Date | null; endDate: Date | null } }));
vi.mock("@/lib/prisma", () => ({ prisma: { project: { findUnique: async () => proj.value } } }));

import { inBounds, weekBounds } from "./report-week";

describe("weekBounds", () => {
  it("시작 전 · 종료일 없음 → 1주차는 본다", async () => {
    proj.value = { startDate: new Date("2099-01-05"), endDate: null };
    const b = await weekBounds("p");
    expect(inBounds(1, b)).toBe(true);
    expect(inBounds(2, b)).toBe(false);
  });
  it("범위 밖 · 0 · 시작일 없음", async () => {
    proj.value = { startDate: new Date("2026-10-19"), endDate: new Date("2027-02-26") };
    const b = await weekBounds("p");
    expect(inBounds(0, b)).toBe(false);
    expect(inBounds(2000000, b)).toBe(false);
    proj.value = { startDate: null, endDate: null };
    expect(inBounds(1, await weekBounds("p"))).toBe(false);
  });
});

/**
 * @file src/app/dashboard/weekly-report/constants.test.ts
 * @description
 * 주간보고 주차 드롭다운 라벨(주차 + 기간) 계산을 검사합니다.
 *
 * 초보자 가이드:
 * 1. 프로젝트 시작일이 속한 주의 월요일이 1주차 시작입니다.
 * 2. 라벨은 "N주차 (M/D ~ M/D)" 형식, 월요일~금요일입니다.
 */

import { describe, it, expect } from "vitest";
import { getProjectWeekInfo, getISOWeekInfo, getWeekDateRange, formatWeekOptionLabel, getProjectWeekDateRange } from "./constants";

describe("formatWeekOptionLabel", () => {
  it("프로젝트 주차 라벨에 월~금 기간을 붙인다", () => {
    // 2026-01-08(목) 시작 → 1주차 1/5(월) ~ 1/9(금)
    const start = new Date(2026, 0, 8);
    const w1 = getProjectWeekDateRange(start, 1);
    expect(formatWeekOptionLabel(1, w1.start, w1.end)).toBe("1주차 (1/5 ~ 1/9)");

    // 주말에 월이 바뀌는 주
    const w4 = getProjectWeekDateRange(start, 4);
    expect(formatWeekOptionLabel(4, w4.start, w4.end)).toBe("4주차 (1/26 ~ 1/30)");
  });
});

it("일요일 시작 프로젝트도 주말까지 주차를 유지하고 다음 월요일에만 넘어간다", () => {
  const start = new Date("2026-11-01T00:00:00+09:00");
  for (const day of [14, 18, 19, 20]) {
    const info = getProjectWeekInfo(new Date(`2026-12-${day}T12:00:00+09:00`), start);
    expect(info.week).toBe(8);
    expect(info.weekStart.toISOString()).toBe("2026-12-13T15:00:00.000Z");
    expect(info.weekEnd.toISOString()).toBe("2026-12-18T14:59:59.999Z");
  }
  expect(getProjectWeekInfo(new Date("2026-12-21T00:00:00+09:00"), start).week).toBe(9);
});

it("연말을 넘기는 달력 주차도 월요일부터 금요일까지다", () => {
  const info = getISOWeekInfo(new Date("2027-01-03T22:00:00+09:00"));
  expect(info.weekEnd.toISOString()).toBe("2027-01-01T14:59:59.999Z");
  expect(getWeekDateRange(info.year, info.week)).toEqual({ start: info.weekStart, end: info.weekEnd });
});

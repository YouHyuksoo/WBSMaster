/**
 * @file src/lib/progress-report/dates.test.ts
 * @description
 * KST 날짜 도우미를 검사한다.
 *
 * 초보자 가이드:
 * 1. UTC 15시는 한국 다음 날 0시다
 */

import { describe, expect, it } from "vitest";
import { addDays, dayDiff, toDay } from "./dates";

describe("dates", () => {
  it("UTC 15시는 한국 날짜로 다음 날", () => {
    expect(toDay(new Date("2026-12-23T15:00:00Z"))).toBe("2026-12-24");
    expect(toDay("2026-12-24T00:00:00.000Z")).toBe("2026-12-24");
    expect(toDay("2026-12-24")).toBe("2026-12-24");
  });
  it("일수 계산", () => {
    expect(dayDiff("2026-12-09", "2026-12-24")).toBe(15);
    expect(addDays("2026-12-28", 6)).toBe("2027-01-03");
  });
});

/**
 * @file src/lib/progress-report/dates.ts
 * @description
 * 진행보고 날짜 계산을 Asia/Seoul 달력 날짜(YYYY-MM-DD) 기준으로 한다.
 *
 * 초보자 가이드:
 * 1. **toDay**: Date · ISO 문자열 → 한국 날짜 문자열 (DB 의 UTC 자정이 하루 밀리지 않게)
 * 2. **dayDiff**: 두 날짜 사이 일수
 * 3. **addDays**: 날짜에 일수 더하기
 */

import type { Day } from "./types";

const KST = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" });
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Date 또는 문자열을 한국 달력 날짜로 바꾼다. 이미 YYYY-MM-DD 면 그대로 */
export function toDay(d: Date | string): Day {
  if (typeof d === "string" && DAY_RE.test(d)) return d;
  return KST.format(typeof d === "string" ? new Date(d) : d);
}

/** null 을 허용하는 toDay */
export function toDayOrNull(d: Date | string | null | undefined): Day | null {
  return d ? toDay(d) : null;
}

function utc(day: Day): number {
  const [y, m, dd] = day.split("-").map(Number);
  return Date.UTC(y, m - 1, dd);
}

/** b − a (일) */
export function dayDiff(a: Day, b: Day): number {
  return Math.round((utc(b) - utc(a)) / 86_400_000);
}

/** day + n 일 */
export function addDays(day: Day, n: number): Day {
  return new Date(utc(day) + n * 86_400_000).toISOString().slice(0, 10);
}

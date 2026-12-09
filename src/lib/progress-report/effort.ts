/**
 * @file src/lib/progress-report/effort.ts
 * @description
 * 주간보고 항목 공수(일) 값을 읽는다.
 *
 * 초보자 가이드:
 * 1. undefined = 바꾸지 않음, 빈 값 · 잘못된 값 = null, 0 이상 숫자만 저장
 */

export function parseEffortDays(v: unknown): number | null | undefined {
  if (v === undefined) return undefined;
  if (v === null || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 10) / 10 : null;
}

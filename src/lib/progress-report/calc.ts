/**
 * @file src/lib/progress-report/calc.ts
 * @description
 * 진행보고 숫자 계산(계획 % · 판정 · 가중 진도 · 주차별 계획 · 영역 요약)을 하는 순수 함수 모음. 규칙은 설계 5장.
 *
 * 초보자 가이드:
 * 1. **planPct**: 시작~종료를 달력 일수로 나눠 기준일까지 지난 비율
 * 2. **verdict**: 종료 지남 & 100 미만 또는 차이 < −15 → LATE, −15 ≤ 차이 < −5 → RISK, 그 밖 OK
 * 3. **weighted**: 가중 평균 (가중치 합 0 이면 null)
 * 4. **areaSummary**: 영역별 작업 수 · 단순 평균 · 판정 (열린 이슈가 있으면 최소 RISK)
 */

import { dayDiff } from "./dates";
import type { BaselineItem, Day, Verdict } from "./types";

const round1 = (n: number) => Math.round(n * 10) / 10;

/** 오늘까지 계획 % (시작 전 0, 종료일 당일부터 100). 날짜가 없으면 null */
export function planPct(start: Day | null, end: Day | null, asOf: Day): number | null {
  if (!start || !end) return null;
  const total = dayDiff(start, end) + 1;
  if (total <= 0) return null;
  const elapsed = dayDiff(start, asOf) + 1;
  return round1(Math.min(100, Math.max(0, (elapsed / total) * 100)));
}

/** 판정. 계획 · 실적 중 하나라도 없으면 null */
export function verdict(plan: number | null, actual: number | null, end: Day | null, asOf: Day): Verdict | null {
  if (plan === null || actual === null) return null;
  if (end && dayDiff(end, asOf) > 0 && actual < 100) return "LATE";
  const gap = actual - plan;
  if (gap < -15) return "LATE";
  if (gap < -5) return "RISK";
  return "OK";
}

/** 가중 평균 (소수 1자리). 가중치 합 0 이거나 값이 하나라도 없으면 null */
export function weighted(rows: { weight: number; value: number | null }[]): number | null {
  const sum = rows.reduce((s, r) => s + r.weight, 0);
  if (sum <= 0 || rows.some((r) => r.value === null)) return null;
  return round1(rows.reduce((s, r) => s + r.weight * (r.value as number), 0) / sum);
}

/** 주 끝(일요일)마다 가중 누계 계획 %. 날짜 없는 작업은 0 으로 본다 */
export function weeklyPlanSeries(items: BaselineItem[], weekEnds: Day[]): number[] {
  return weekEnds.map((we) => weighted(items.map((i) => ({ weight: i.weight, value: planPct(i.start, i.end, we) ?? 0 }))) ?? 0);
}

export interface AreaStat {
  count: number;
  plan: number;
  actual: number;
  verdict: Verdict;
}

/** 영역별 요약. 계획 · 실적은 작업 단순 평균 (단기 프로젝트 작업은 가중치가 모두 1) */
export function areaSummary(
  tasks: { areaId: string | null; plan: number | null; actual: number; end: Day | null }[],
  openIssueAreaIds: string[],
  asOf: Day,
): Map<string | null, AreaStat> {
  const groups = new Map<string | null, typeof tasks>();
  for (const t of tasks) groups.set(t.areaId, [...(groups.get(t.areaId) ?? []), t]);
  const out = new Map<string | null, AreaStat>();
  for (const [areaId, list] of groups) {
    const plan = round1(list.reduce((s, t) => s + (t.plan ?? 0), 0) / list.length);
    const actual = round1(list.reduce((s, t) => s + t.actual, 0) / list.length);
    const lateEnd = list.some((t) => t.end && dayDiff(t.end, asOf) > 0 && t.actual < 100);
    let v: Verdict = lateEnd ? "LATE" : (verdict(plan, actual, null, asOf) as Verdict);
    if (v === "OK" && areaId && openIssueAreaIds.includes(areaId)) v = "RISK";
    out.set(areaId, { count: list.length, plan, actual, verdict: v });
  }
  return out;
}

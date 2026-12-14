/**
 * @file scripts/progress-snapshot-estimate.ts
 * @description
 * 지난 주차 고객 진행보고의 실적을 추정한다 (backfill-progress-snapshots.ts 가 쓴다).
 *
 * 초보자 가이드:
 * 1. 지난 주차의 WBS 실적은 기록이 없다 (collect 는 지금 진척값을 준다)
 * 2. 그래서 작업마다 "그 주 기준일의 계획 %" 와 "지금 실적" 중 작은 값을 쓴다 (2026-12-14 PM 결정)
 * 3. 계획 날짜가 없는 작업은 0 으로 둔다
 * 4. 앞 주차 누계 실적은 DB 가 아니라 방금 만든 앞 주차 값(earlier)으로 채운다 — 미리보기에서도 같은 숫자가 나오게
 */

import { planPct } from "../src/lib/progress-report/calc";
import { snapshotFromWbs } from "../src/lib/progress-report/baseline";
import type { ReportInput } from "../src/lib/progress-report/input";

export interface WeekActual { week: number; value: number }

export function estimatePastInput(input: ReportInput, earlier: WeekActual[]): ReportInput {
  const plan = input.baseline?.items ?? snapshotFromWbs(input.wbs);
  const planById = new Map(plan.map((p) => [p.wbsId, p]));
  const wbs = input.wbs.map((w) => {
    const p = planById.get(w.id);
    const pct = planPct(p?.start ?? null, p?.end ?? null, input.asOf);
    // 내림: 반올림하면 추정 실적이 계획보다 높게 나오는 주가 생긴다
    return { ...w, progress: Math.min(w.progress, Math.floor(pct ?? 0)) };
  });
  const weekActuals = earlier.filter((a) => a.week < input.week).map((a) => ({ week: a.week, value: a.value, source: "snapshot" as const }));
  return { ...input, wbs, weekActuals };
}

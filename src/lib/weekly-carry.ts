/**
 * @file src/lib/weekly-carry.ts
 * @description 전주 계획과 이번 주 실적을 한 건씩 대조한다.
 * 초보자 가이드:
 * 1. 이월 식별자를 먼저 배정하고, 이전 자료만 담당자와 제목 또는 작업 연결로 대조한다.
 * 2. 같은 실적을 두 계획에 중복 배정하지 않는다.
 */
type Task = { title: string; linkedWbsId?: string | null; ownerId?: string | null };
export function pairPlans<P extends Task & { id: string }, R extends Task & { sourcePlanId?: string | null }>(
  plans: P[], results: R[],
) {
  const pairs = plans.map(plan => ({ plan, result: undefined as R | undefined }));
  const remaining = new Set(results);
  const title = (t: Task) => t.title.trim().replace(/\s+/g, " ");
  function assign(matches: (p: P, r: R) => boolean) {
    for (const pair of pairs) {
      if (pair.result) continue;
      const hit = [...remaining].find(r => (!pair.plan.ownerId || !r.ownerId || pair.plan.ownerId === r.ownerId)
        && matches(pair.plan, r));
      if (hit) {
        pair.result = hit;
        remaining.delete(hit);
      }
    }
  }
  assign((p, r) => r.sourcePlanId === p.id);
  assign((p, r) => !r.sourcePlanId && title(p) === title(r)
    && (!p.linkedWbsId || !r.linkedWbsId || p.linkedWbsId === r.linkedWbsId));
  assign((p, r) => !r.sourcePlanId && !!p.linkedWbsId && p.linkedWbsId === r.linkedWbsId);
  return { pairs, extra: [...remaining] };
}

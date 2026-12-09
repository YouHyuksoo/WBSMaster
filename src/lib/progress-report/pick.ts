/**
 * @file src/lib/progress-report/pick.ts
 * @description
 * 주간 업무보고 작성 때 "내 이번 주 WBS 작업" 후보를 고른다.
 *
 * 초보자 가이드:
 * 1. 내가 담당인 말단 WBS 중 그 주와 기간이 겹치고 완료(100) 전인 것
 * 2. 코드 순으로 정렬
 */

import { toDayOrNull } from "./dates";

export interface PickableWbs {
  id: string;
  code: string;
  name: string;
  progress: number;
}

export function pickableWbs(
  items: { id: string; code: string; name: string; progress: number; startDate?: string | null; endDate?: string | null; hasChildren?: boolean; assignees?: { id: string }[] }[],
  userId: string,
  weekStart: string,
  weekEnd: string,
): PickableWbs[] {
  return items
    .filter((w) => !w.hasChildren && w.progress < 100 && (w.assignees ?? []).some((a) => a.id === userId))
    .filter((w) => { const s = toDayOrNull(w.startDate), e = toDayOrNull(w.endDate); return !!s && !!e && s <= weekEnd && e >= weekStart; })
    .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }))
    .map(({ id, code, name, progress }) => ({ id, code, name, progress }));
}

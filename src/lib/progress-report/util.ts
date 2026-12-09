/**
 * @file src/lib/progress-report/util.ts
 * @description
 * 진행보고 모델을 만들 때 쓰는 작은 도우미(칸 만들기 · WBS 말단 · 주차 계산).
 *
 * 초보자 가이드:
 * 1. **c**: 값 + 출처 키로 Cell 을 만든다
 * 2. **leaves / leavesUnder**: 자식 없는 WBS
 * 3. **firstMonday / isoWeek**: 프로젝트 주차 · ISO 주차
 */

import { addDays } from "./dates";
import type { ReportInput, WbsNode } from "./input";
import type { Cell, Day } from "./types";
import type { FieldKey } from "./fields";

export const c = <T,>(value: T | null | undefined, field: FieldKey, ref?: string): Cell<T> =>
  ref ? { value: value ?? null, field, ref } : { value: value ?? null, field };

/** 프로젝트 시작일이 든 주의 월요일 */
export function firstMonday(projectStart: Day): Day {
  const dow = new Date(projectStart + "T00:00:00Z").getUTCDay();
  return addDays(projectStart, -(dow === 0 ? 6 : dow - 1));
}

/** ISO 주차 */
export function isoWeek(day: Day): { year: number; week: number } {
  const d = new Date(day + "T00:00:00Z");
  const dow = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dow);
  const y = d.getUTCFullYear();
  return { year: y, week: Math.ceil(((d.getTime() - Date.UTC(y, 0, 1)) / 86_400_000 + 1) / 7) };
}

/** 자식이 없는 WBS (말단) */
export function leaves(wbs: WbsNode[]): WbsNode[] {
  const parents = new Set(wbs.map((w) => w.parentId).filter(Boolean));
  return wbs.filter((w) => !parents.has(w.id));
}

/** 어떤 WBS 아래(자기 제외)의 말단 */
export function leavesUnder(wbs: WbsNode[], rootId: string): WbsNode[] {
  const ids = new Set([rootId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const w of wbs) if (w.parentId && ids.has(w.parentId) && !ids.has(w.id)) { ids.add(w.id); grew = true; }
  }
  return leaves(wbs).filter((w) => w.id !== rootId && ids.has(w.id));
}


/** 마일스톤 WBS: 하루짜리(시작 = 종료) 말단 작업 + 설정 더하기 − 빼기 (미리보기 · 점검 공용) */
export function milestoneWbs(input: Pick<ReportInput, "wbs" | "setting">): WbsNode[] {
  const inc = new Set(input.setting?.milestoneInclude ?? []);
  const exc = new Set(input.setting?.milestoneExclude ?? []);
  const leafIds = new Set(leaves(input.wbs).map((w) => w.id));
  return input.wbs.filter((w) => !exc.has(w.id) && (inc.has(w.id) || (leafIds.has(w.id) && !!w.start && w.start === w.end)));
}

/** 긴 목록을 문장에 넣을 때: 앞 max 개 + "외 n개" */
export function listOf(items: string[], max = 10): string {
  return items.length <= max ? items.join(", ") : `${items.slice(0, max).join(", ")} 외 ${items.length - max}개`;
}

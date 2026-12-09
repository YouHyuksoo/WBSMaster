/**
 * @file src/lib/progress-report/baseline.ts
 * @description
 * 계획 기준 스냅숏 만들기와 기준 ↔ 현재 WBS 차이 계산 (설계 4.1).
 *
 * 초보자 가이드:
 * 1. **snapshotFromWbs**: 현재 WBS 를 기준 항목 목록으로 복사
 * 2. **diffBaseline**: 작업 추가 · 삭제 · 날짜 · 가중치 · 이름 변경을 wbsId 로 맞춰 찾는다 (코드만 바뀐 이동은 변경 아님)
 */

import type { BaselineItem } from "./types";

export type PlanDiffKind = "ADDED" | "REMOVED" | "DATE" | "WEIGHT" | "NAME";

export interface PlanDiff {
  kind: PlanDiffKind;
  wbsId: string;
  code: string;
  name: string;
  before?: Partial<BaselineItem>;
  after?: Partial<BaselineItem>;
}

/** 현재 WBS → 기준 항목 */
export function snapshotFromWbs(
  wbs: { id: string; code: string; name: string; level: number; parentId: string | null; start: string | null; end: string | null; weight: number }[],
): BaselineItem[] {
  return wbs.map((w) => ({ wbsId: w.id, code: w.code, name: w.name, level: w.level, parentId: w.parentId, start: w.start, end: w.end, weight: w.weight }));
}

/** 기준 대비 현재 차이 */
export function diffBaseline(base: BaselineItem[], current: BaselineItem[]): PlanDiff[] {
  const out: PlanDiff[] = [];
  const cur = new Map(current.map((c) => [c.wbsId, c]));
  const old = new Map(base.map((b) => [b.wbsId, b]));
  for (const b of base) {
    const c = cur.get(b.wbsId);
    if (!c) {
      out.push({ kind: "REMOVED", wbsId: b.wbsId, code: b.code, name: b.name, before: b });
      continue;
    }
    if (b.start !== c.start || b.end !== c.end)
      out.push({ kind: "DATE", wbsId: c.wbsId, code: c.code, name: c.name, before: { start: b.start, end: b.end }, after: { start: c.start, end: c.end } });
    if (b.weight !== c.weight)
      out.push({ kind: "WEIGHT", wbsId: c.wbsId, code: c.code, name: c.name, before: { weight: b.weight }, after: { weight: c.weight } });
    if (b.name !== c.name)
      out.push({ kind: "NAME", wbsId: c.wbsId, code: c.code, name: c.name, before: { name: b.name }, after: { name: c.name } });
  }
  for (const c of current) if (!old.has(c.wbsId)) out.push({ kind: "ADDED", wbsId: c.wbsId, code: c.code, name: c.name, after: c });
  return out;
}

/** 변경 한 줄 요약 (보고서 4장 "계획 변경" 내용 칸) */
export function describeDiff(d: PlanDiff): string {
  switch (d.kind) {
    case "ADDED": return `${d.code} ${d.name} 추가`;
    case "REMOVED": return `${d.code} ${d.name} 삭제`;
    case "DATE": return `${d.code} ${d.name} 일정 ${d.before?.start ?? "-"}~${d.before?.end ?? "-"} → ${d.after?.start ?? "-"}~${d.after?.end ?? "-"}`;
    case "WEIGHT": return `${d.code} ${d.name} 가중치 ${d.before?.weight} → ${d.after?.weight}`;
    case "NAME": return `${d.code} 이름 ${d.before?.name} → ${d.after?.name}`;
  }
}

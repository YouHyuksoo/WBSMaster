/**
 * @file src/app/dashboard/weekly-report/progress/settings/BaselinePanels.tsx
 * @description
 * 계획 기준 · 지난 주차 수기 실적 패널.
 *
 * 초보자 가이드:
 * 1. 계획은 현재 WBS에서 가져오고 보고서를 확정할 때 변경 이력을 남긴다.
 * 2. 수기 실적: 확정본이 없는 지난 주차의 누계 실적 % (처음 몇 주용). 확정된 주차는 확정본이 근거라 막힌다
 */

"use client";

import { useEffect, useState } from "react";
import { Button, useToast } from "@/components/ui";
import { useBaselineStatus, useManualActuals, useSaveManualActuals } from "@/hooks/useProgressReport";
import { describeDiff } from "@/lib/progress-report/baseline";
import { INPUT, Panel, dayOf } from "./ui";

const err = (e: unknown) => (e instanceof Error ? e.message : "저장할 수 없습니다.");

export function BaselinePanel({ projectId, active }: { projectId: string; active: boolean }) {
  const { data, isError } = useBaselineStatus(projectId);
  return (
    <Panel id="baseline" title="계획 변경 이력" desc="WBS를 수정하면 보고서 초안에 바로 반영됩니다. 보고서를 확정하면 그때의 일정과 실적이 보존됩니다." active={active}>
      {isError ? <p className="text-sm text-error">변경 이력을 불러올 수 없습니다.</p> : !data ? (
        <p className="text-sm text-text-secondary">불러오는 중...</p>
      ) : (
        <div className="space-y-2 text-sm text-text dark:text-white">
          {data.pending.length > 0 && (
            <>
              <p>초안에 반영된 변경 {data.pending.length}건</p>
              <ul className="max-h-40 overflow-auto space-y-1 text-xs">
                {data.pending.map((d, i) => <li key={i}>{describeDiff(d)}</li>)}
              </ul>
            </>
          )}
          {data.current && <p>최근 저장한 계획 v{data.current.version} · {dayOf(data.current.createdAt)}</p>}
          {data.history.length > 0 && (
            <ul className="space-y-1 text-xs text-text-secondary">
              {data.history.map(h => <li key={h.version}>v{h.version} · {h.decidedAt && dayOf(h.decidedAt) + " · "}{h.reason}</li>)}
            </ul>
          )}
        </div>
      )}
    </Panel>
  );
}

export function ManualPanel({ projectId, currentWeek, active }: { projectId: string; currentWeek: number | null; active: boolean }) {
  const toast = useToast();
  const { data } = useManualActuals(projectId);
  const save = useSaveManualActuals(projectId);
  const [vals, setVals] = useState<Record<number, string>>({});
  useEffect(() => setVals(Object.fromEntries((data?.items ?? []).map((i) => [i.weekNumber, String(i.cumulativeActual)]))), [data]);
  const weeks = currentWeek ? Array.from({ length: Math.max(0, currentWeek - 1) }, (_, i) => i + 1) : [];
  const confirmed = new Set(data?.confirmedWeeks ?? []);
  const onSave = async () => {
    const items = weeks.filter((w) => !confirmed.has(w)).map((w) => ({ weekNumber: w, cumulativeActual: vals[w]?.trim() ? Number(vals[w]) : null }));
    if (items.some((i) => i.cumulativeActual !== null && (Number.isNaN(i.cumulativeActual) || i.cumulativeActual < 0 || i.cumulativeActual > 100))) return toast.error("누계 실적은 0~100 사이 숫자여야 합니다.");
    try { await save.mutateAsync(items); toast.success("지난 주차 실적을 저장했습니다."); } catch (e) { toast.error(err(e)); }
  };
  return (
    <Panel id="manual" title="지난 주차 실적 (수기)" desc={'기록이 없는 지난 주차(확정본 없는 주)의 누계 실적 %. 1장 주차별 누계 진도 차트 · 2장 주차별 진도 표의 실적에 쓴다. 비우면 그 주는 "-"로 나간다. 확정한 주차는 확정본 숫자를 쓴다.'} active={active}>
      {weeks.length === 0 ? <p className="text-sm text-text-secondary">지난 주차가 없습니다.</p> : (
        <div className="flex flex-wrap gap-2">
          {weeks.map((w) => (
            <label key={w} className="flex items-center gap-1 text-sm text-text dark:text-white">
              {w}주
              <input className={`${INPUT} w-20`} inputMode="decimal" value={confirmed.has(w) ? "확정" : vals[w] ?? ""} disabled={confirmed.has(w)} onChange={(e) => setVals({ ...vals, [w]: e.target.value })} aria-label={`${w}주차 누계 실적`} />%
            </label>
          ))}
        </div>
      )}
      <Button variant="primary" size="sm" onClick={onSave} disabled={save.isPending || weeks.length === 0}>저장</Button>
    </Panel>
  );
}

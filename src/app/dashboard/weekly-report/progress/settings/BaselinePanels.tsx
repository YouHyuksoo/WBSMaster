/**
 * @file src/app/dashboard/weekly-report/progress/settings/BaselinePanels.tsx
 * @description
 * 계획 기준 · 지난 주차 수기 실적 패널.
 *
 * 초보자 가이드:
 * 1. 계획 기준: 계획 % 와 판정의 잣대. 처음 한 번 확정하고, WBS 일정 · 가중치가 바뀌면 사유와 함께 반영한다 (반영 기록이 4장 계획 변경)
 * 2. 수기 실적: 확정본이 없는 지난 주차의 누계 실적 % (처음 몇 주용). 확정된 주차는 확정본이 근거라 막힌다
 */

"use client";

import { useEffect, useState } from "react";
import { Button, useToast } from "@/components/ui";
import { useMeetingMinutes } from "@/hooks/useMeetingMinutes";
import { useBaselineStatus, useManualActuals, useSaveBaseline, useSaveManualActuals } from "@/hooks/useProgressReport";
import { describeDiff } from "@/lib/progress-report/baseline";
import { INPUT, Panel, dayOf } from "./ui";

const err = (e: unknown) => (e instanceof Error ? e.message : "저장할 수 없습니다.");

export function BaselinePanel({ projectId, active }: { projectId: string; active: boolean }) {
  const toast = useToast();
  const { data } = useBaselineStatus(projectId);
  const { data: minutes = [] } = useMeetingMinutes({ projectId });
  const save = useSaveBaseline(projectId);
  const [reason, setReason] = useState("");
  const [decidedAt, setDecidedAt] = useState("");
  const [minuteId, setMinuteId] = useState("");
  const onSave = async () => {
    try {
      const r = await save.mutateAsync(data?.current ? { reason, decidedAt: decidedAt || undefined, meetingMinuteId: minuteId || undefined } : {});
      toast.success(`계획 기준 v${r.version} 을 저장했습니다.`);
      setReason(""); setDecidedAt(""); setMinuteId("");
    } catch (e) { toast.error(err(e)); }
  };
  return (
    <Panel id="baseline" title="계획 기준" desc={"계획 % · 판정을 재는 잣대(WBS 일정 · 가중치 사본). 확정 전에는 현재 WBS 로 계산하고 보고서에 \"기준 확정 전\"이 붙는다. 확정 뒤 WBS 가 바뀌면 사유 · 근거 회의와 함께 새 버전으로 남기고, 4장 계획 변경에 나간다."} active={active}>
      {!data ? <p className="text-sm text-text-secondary">불러오는 중...</p> : !data.current ? (
        <div className="flex items-center gap-3">
          <span className="text-sm text-text-secondary">아직 기준이 없습니다. 지금 WBS 를 처음 기준(v1)으로 확정합니다.</span>
          <Button variant="primary" size="sm" onClick={onSave} disabled={save.isPending}>처음 기준 확정</Button>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-sm text-text dark:text-white">현재 기준 v{data.current.version} ({dayOf(data.current.createdAt)})</p>
          {data.pending.length === 0 ? <p className="text-xs text-text-secondary">기준에 반영 안 된 WBS 변경이 없습니다.</p> : (
            <>
              <p className="text-xs text-warning">반영 안 된 WBS 변경 {data.pending.length}건</p>
              <ul className="max-h-40 overflow-auto rounded-lg border border-border dark:border-border-dark px-3 py-2 text-xs text-text dark:text-white space-y-0.5">
                {data.pending.map((d, i) => <li key={i}>{describeDiff(d)}</li>)}
              </ul>
              <textarea className={INPUT} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="변경 사유 (필수, 4장 계획 변경에 나온다)" rows={2} />
              <div className="grid grid-cols-2 gap-2">
                <input type="date" className={INPUT} value={decidedAt} onChange={(e) => setDecidedAt(e.target.value)} aria-label="협의일" />
                <select className={INPUT} value={minuteId} onChange={(e) => setMinuteId(e.target.value)} aria-label="근거 회의록">
                  <option value="">근거 회의록 (선택)</option>
                  {minutes.map((m: { id: string; title?: string; code?: string }) => <option key={m.id} value={m.id}>{m.code ? `${m.code} ` : ""}{m.title}</option>)}
                </select>
              </div>
              <Button variant="primary" size="sm" onClick={onSave} disabled={save.isPending || !reason.trim()}>변경 반영 (v{data.current.version + 1})</Button>
            </>
          )}
          {data.history.length > 0 && (
            <ul className="text-xs text-text-secondary space-y-0.5">
              {data.history.map((h) => <li key={h.version}>v{h.version} · {dayOf(h.decidedAt)} · {h.reason}</li>)}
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

/**
 * @file src/app/dashboard/weekly-report/progress/settings/PlanPanels.tsx
 * @description
 * 단계 배치 · 단기 프로젝트 · 마일스톤 패널.
 *
 * 초보자 가이드:
 * 1. 단계 배치: 분석·설계 · 개발 · 테스트 · 오픈 띠가 어느 WBS 기간을 쓰는지 (처음엔 WBS 코드로 채운 초기값, 저장해야 보고서에 쓰인다)
 * 2. 단기 프로젝트: 시연 개발처럼 마감이 따로 있는 묶음. 마감일로 D-day, 단계 이름으로 마감 마일스톤, 단계 시작 · 종료일로 1장 간트의 단기 프로젝트 단계 띠
 * 3. 마일스톤: 하루짜리 말단 작업은 자동, 여기서 더하거나 뺀다
 */

"use client";

import { useEffect, useState } from "react";
import { Button, useToast } from "@/components/ui";
import { useWbsItems } from "@/hooks";
import { useSaveProgressSettings } from "@/hooks/useProgressReport";
import type { ProgressSettings, SprintSetting } from "@/lib/progress-report/api-types";
import { PHASES } from "@/lib/progress-report/defaults";
import { INPUT, Panel, WbsPicker } from "./ui";

type P = { projectId: string; settings: ProgressSettings; active: boolean };

function useSaver(projectId: string, okMsg: string) {
  const toast = useToast();
  const save = useSaveProgressSettings(projectId);
  const run = async (data: Parameters<typeof save.mutateAsync>[0]) => {
    try { await save.mutateAsync(data); toast.success(okMsg); }
    catch (e) { toast.error(e instanceof Error ? e.message : "저장할 수 없습니다."); }
  };
  return { run, pending: save.isPending };
}

export function PhasePanel({ projectId, settings, active }: P) {
  const { data: wbs = [] } = useWbsItems({ projectId, flat: true });
  const [map, setMap] = useState(settings.phaseMap);
  useEffect(() => setMap(settings.phaseMap), [settings.phaseMap]);
  const { run, pending } = useSaver(projectId, "단계 배치를 저장했습니다.");
  const ids = (phase: string) => map.find((m) => m.phase === phase)?.wbsIds ?? [];
  const set = (phase: (typeof PHASES)[number], wbsIds: string[]) => setMap([...map.filter((m) => m.phase !== phase), { phase, wbsIds }]);
  return (
    <Panel id="phase" title="단계 배치" desc={'1장 간트 맨 위 "단계" 띠를 그린다. 단계마다 WBS 를 고르면, 고른 작업의 가장 이른 시작 ~ 가장 늦은 종료가 그 단계 띠의 기간이 된다. 모두 비우면 띠가 비고 확정이 막힌다.'} active={active}>
      {!settings.saved.setting && <p className="text-xs text-warning">아직 저장 전 초기값입니다. 확인 후 저장해야 보고서에 쓰입니다.</p>}
      {PHASES.map((ph) => (
        <div key={ph} className="grid grid-cols-[6rem_1fr] gap-3 items-start">
          <span className="pt-2 text-sm font-medium text-text dark:text-white">{ph}</span>
          <WbsPicker items={wbs} value={ids(ph)} onChange={(v) => set(ph, v)} filter={(w) => w.levelNumber <= 3} />
        </div>
      ))}
      <Button variant="primary" size="sm" disabled={pending} onClick={() => run({ phaseMap: PHASES.map((phase) => ({ phase, wbsIds: ids(phase) })) })}>저장</Button>
    </Panel>
  );
}

export function SprintPanel({ projectId, settings, active }: P) {
  const { data: wbs = [] } = useWbsItems({ projectId, flat: true });
  const [list, setList] = useState<SprintSetting[]>(settings.sprints);
  useEffect(() => setList(settings.sprints), [settings.sprints]);
  const { run, pending } = useSaver(projectId, "단기 프로젝트를 저장했습니다.");
  const upd = (i: number, p: Partial<SprintSetting>) => setList(list.map((s, j) => (j === i ? { ...s, ...p } : s)));
  const tops = wbs.filter((w) => w.levelNumber <= 2).sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
  return (
    <Panel id="sprint" title="단기 프로젝트" desc="시연 개발처럼 마감이 따로 있는 WBS 대분류. 이 아래 작업들로 1장 영역별 현황 · 2장 작업별 진도 · D-day · 마감 마일스톤을 만든다. 비우면 확정이 막힌다." active={active}>
      {!settings.saved.sprints && list.length > 0 && <p className="text-xs text-warning">아직 저장 전 초기값입니다.</p>}
      {list.map((s, i) => (
        <div key={i} className="space-y-2 rounded-lg border border-border dark:border-border-dark p-3">
          <div className="grid grid-cols-[1fr_10rem_auto] gap-2">
            <select className={INPUT} value={s.wbsId} onChange={(e) => upd(i, { wbsId: e.target.value })} aria-label="단기 프로젝트 WBS">
              <option value="">WBS 선택</option>
              {tops.map((w) => <option key={w.id} value={w.id}>{w.code} {w.name}</option>)}
            </select>
            <input type="date" className={INPUT} value={s.deadline ?? ""} onChange={(e) => upd(i, { deadline: e.target.value })} aria-label="마감일" />
            <Button variant="outline" size="sm" onClick={() => setList(list.filter((_, j) => j !== i))}>삭제</Button>
          </div>
          <p className="text-xs text-text-secondary">단계 — 시작 · 종료일을 넣으면 1장 간트에 단기 프로젝트 단계 띠로 나간다. 날짜가 빈 단계는 띠에서 빠진다. 마지막 단계 이름은 마감 마일스톤이 된다.</p>
          {s.stages.map((st, k) => (
            <div key={k} className="grid grid-cols-[1fr_10rem_10rem_auto] gap-2">
              <input className={INPUT} value={st.name} onChange={(e) => upd(i, { stages: s.stages.map((x, m) => (m === k ? { ...x, name: e.target.value } : x)) })} placeholder="단계 이름" />
              <input type="date" className={INPUT} value={st.start ?? ""} onChange={(e) => upd(i, { stages: s.stages.map((x, m) => (m === k ? { ...x, start: e.target.value || null } : x)) })} aria-label="단계 시작" />
              <input type="date" className={INPUT} value={st.end ?? ""} onChange={(e) => upd(i, { stages: s.stages.map((x, m) => (m === k ? { ...x, end: e.target.value || null } : x)) })} aria-label="단계 종료" />
              <Button variant="outline" size="sm" onClick={() => upd(i, { stages: s.stages.filter((_, m) => m !== k) })}>빼기</Button>
            </div>
          ))}
          <Button variant="outline" size="sm" onClick={() => upd(i, { stages: [...s.stages, { name: "", start: null, end: null }] })}>단계 추가</Button>
        </div>
      ))}
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={() => setList([...list, { wbsId: "", deadline: null, stages: [] }])}>단기 프로젝트 추가</Button>
        <Button variant="primary" size="sm" disabled={pending || list.some((s) => !s.wbsId || !s.deadline)}
          onClick={() => run({ sprints: list.map((s) => ({ wbsId: s.wbsId, deadline: s.deadline!, stages: s.stages.filter((x) => x.name.trim()) })) })}>저장</Button>
      </div>
    </Panel>
  );
}

export function MilestonePanel({ projectId, settings, active }: P) {
  const { data: wbs = [] } = useWbsItems({ projectId, flat: true });
  const [inc, setInc] = useState(settings.milestoneInclude);
  const [exc, setExc] = useState(settings.milestoneExclude);
  useEffect(() => { setInc(settings.milestoneInclude); setExc(settings.milestoneExclude); }, [settings.milestoneInclude, settings.milestoneExclude]);
  const { run, pending } = useSaver(projectId, "마일스톤 설정을 저장했습니다.");
  return (
    <Panel id="milestone" title="마일스톤" desc="1장 간트 마일스톤 줄. 시작일 = 종료일인 하루짜리 말단 WBS(킥오프 · 중간보고 등)는 자동으로 들어가니, 빠진 것은 더하고 필요 없는 것은 뺀다. 12개가 넘으면 글자가 겹쳐 경고가 뜬다." active={active}>
      <div className="grid grid-cols-[6rem_1fr] gap-3 items-start">
        <span className="pt-2 text-sm font-medium text-text dark:text-white">더하기</span>
        <WbsPicker items={wbs} value={inc} onChange={setInc} filter={(w) => !w.hasChildren} />
        <span className="pt-2 text-sm font-medium text-text dark:text-white">빼기</span>
        <WbsPicker items={wbs} value={exc} onChange={setExc} filter={(w) => !w.hasChildren} />
      </div>
      <Button variant="primary" size="sm" disabled={pending} onClick={() => run({ milestoneInclude: inc, milestoneExclude: exc })}>저장</Button>
    </Panel>
  );
}

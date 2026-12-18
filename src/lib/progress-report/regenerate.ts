/**
 * @file src/lib/progress-report/regenerate.ts
 * @description 확정 주차의 일정과 진도를 공용 보고서 계산식으로 다시 만든다.
 * 초보자 가이드:
 * 1. 계획 기준에는 WBS 일정 변경만 합치고 실적은 선택한 출처에서 읽는다.
 * 2. 기존 보고서의 기준일, 과거 누계, 주간보고와 이슈 · 협의 내용은 보존한다.
 */
import type { RegenerationMode } from "./api-types";
import { diffBaseline, snapshotFromWbs } from "./baseline";
import { buildFromPlan } from "./build";
import { runChecks } from "./checks";
import { addDays, toDay } from "./dates";
import type { ReportInput } from "./input";
import type { ReportModel } from "./model";

export class RegenerationConflict extends Error {}

export function regenerate(source: ReportInput, saved: ReportModel, mode: RegenerationMode, reason: string) {
  const { week, baseline, projectId } = source;
  // 같은 월요일의 월~일 확정본만 예전 기준을 허용한다. 시작 주가 바뀌면 계속 거부한다.
  const sunday = addDays(source.weekStart, 6);
  const weekEnd = saved.meta.weekRange.value === source.weekStart + " ~ " + sunday ? sunday : source.weekEnd;
  if (saved.meta.projectId !== projectId || saved.meta.week.value !== week ||
      saved.meta.weekRange.value !== `${source.weekStart} ~ ${weekEnd}`) {
    throw new RegenerationConflict("확정 당시와 보고 기간이 다릅니다. 프로젝트 시작일을 확인해 주세요.");
  }
  const current = snapshotFromWbs(source.wbs);
  const byId = new Map(current.map(w => [w.wbsId, w]));
  const items = baseline?.items.map(item => {
    const w = byId.get(item.wbsId);
    return w ? { ...item, start: w.start, end: w.end } : item;
  }) ?? current;
  const diff = baseline ? diffBaseline(baseline.items, items) : [];
  const next = baseline && diff.length ? { version: baseline.version + 1, items } : null;
  const change = next && { version: next.version, diff, reason, decidedAt: toDay(new Date()), meetingMinuteCode: null };
  const previous = new Map([...saved.slide1.gantt, ...saved.slide2.sprintTasks].map(row => [row.key, row.actual.value]));
  const keep = mode === "schedule";
  const chart = saved.slide1.chart;
  const input: ReportInput = {
    ...source, weekEnd, asOf: saved.meta.asOf, baseline: next ?? baseline,
    planChanges: change ? [...source.planChanges, change] : source.planChanges,
    wbs: source.wbs.map(w => ({ ...w, progress: keep ? previous.get(w.id) ?? w.progress : w.progress })),
    weekActuals: chart.weeks.flatMap((n, i) => {
      const value = chart.actual[i].value;
      return n < week && value !== null ? [{ week: n, value, source: "snapshot" as const }] : [];
    }),
  };
  const block = runChecks(input).find(check => check.level === "BLOCK");
  if (block) throw new RegenerationConflict(block.message);
  if (baseline && diffBaseline(items, current).some(d => d.kind !== "NAME")) {
    throw new RegenerationConflict("작업 구성이나 가중치가 바뀌어 일정만 재계산할 수 없습니다. 새 보고서를 확정하면 변경된 WBS가 적용됩니다.");
  }
  // 확정한 이슈를 아래에서 복원하므로 이후 등록된 이슈로 영역 판정을 바꾸지 않는다.
  const model = buildFromPlan({ ...input, issues: [], discussions: [], weeklyItems: [] });
  if (keep) {
    const rows = [...model.slide1.gantt, ...model.slide2.sprintTasks];
    if (rows.length !== previous.size || rows.some(r => r.actual.value !== previous.get(r.key))) {
      throw new RegenerationConflict("작업 구성이나 가중치가 달라 확정 실적을 유지할 수 없습니다. 현재 실적으로 다시 계산해 주세요.");
    }
    const phases = new Map(saved.slide1.phases.map(p => [p.phase, p.progress]));
    for (const p of model.slide1.phases) p.progress = phases.get(p.phase) ?? p.progress;
  }
  const oldAreas = new Map(saved.slide1.areas.map(a => [a.areaId, a]));
  for (const a of model.slide1.areas) {
    const old = oldAreas.get(a.areaId);
    if (!old || (keep && old.actual.value !== a.actual.value)) {
      throw new RegenerationConflict("확정 당시와 작업 영역이 다릅니다. 진행보고 설정을 확인해 주세요.");
    }
    a.issueCount = old.issueCount;
    a.issues = old.issues;
    a.discussions = old.discussions;
    if ((a.verdict.value === "OK" || !a.verdict.value) && old.issueCount.value) a.verdict.value = "RISK";
  }
  model.meta = { ...saved.meta, baselineVersion: model.meta.baselineVersion, dDay: model.meta.dDay };
  model.slide3 = saved.slide3;
  model.slide4.discussions = saved.slide4.discussions;
  model.slide5 = saved.slide5.nextPlanSource === "weekly" ? saved.slide5 : {
    ...saved.slide5, nextPlan: model.slide5.nextPlan, nextPlanSource: model.slide5.nextPlanSource,
  };
  return { model, diff, next, change };
}

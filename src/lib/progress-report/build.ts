/**
 * @file src/lib/progress-report/build.ts
 * @description
 * ReportInput → ReportModel (보고서 1 · 2장과 공통 부분). 전주 실적 · 금주 계획 · 이슈 · 협의(3 · 4장)는 build-records.ts.
 *
 * 초보자 가이드:
 * 1. 초안과 새 확정본은 현재 WBS로 계산한다. 예전 기준은 변경 이력에만 쓴다.
 * 2. 모든 표시 값에 출처 키를 붙인다 (출처 표: fields.ts)
 * 3. 값이 없으면 null — 미리보기는 회색 "-" 로, 채울 것 목록은 checks.ts 가 만든다
 */

import { areaSummary, planPct, verdict, weeklyPlanSeries, weighted } from "./calc";
import { addDays, dayDiff } from "./dates";
import { c, isoWeek, leavesUnder, milestoneWbs } from "./util";
import { diffBaseline, snapshotFromWbs } from "./baseline";
import { buildRecords } from "./build-records";
import type { ReportInput } from "./input";
import type { AreaRow, GanttRow, ReportModel, SprintTaskRow } from "./model";
import type { BaselineItem, Day } from "./types";

const minDay = (ds: (Day | null)[]) => ds.filter(Boolean).sort()[0] ?? null;
const maxDay = (ds: (Day | null)[]) => ds.filter(Boolean).sort().at(-1) ?? null;

export function buildReport(input: ReportInput): ReportModel {
  return buildDraft(input).model;
}

/** 미리보기와 파일 조회는 저장하지 않는다. 확정 시에만 같은 계획과 변경 내역을 함께 보관한다. */
export function buildDraft(input: ReportInput) {
  const items = snapshotFromWbs(input.wbs);
  const previous = input.baseline;
  const diff = previous ? diffBaseline(previous.items, items) : [];
  const changed = !previous || diff.length > 0;
  const version = (previous?.version ?? 0) + (changed ? 1 : 0);
  const reason = diff.length ? "WBS 변경 자동 반영" : null;
  const planChanges = diff.length
    ? [...input.planChanges, { version, diff, reason, decidedAt: null, meetingMinuteCode: null }]
    : input.planChanges;
  const model = buildFromPlan({ ...input, baseline: { version, items }, planChanges });
  return { model, next: changed ? { version, items, diff, reason } : null };
}

/** 확정본 재생성은 선택한 반영 범위에 맞춰 준비한 자료를 사용한다. */
export function buildFromPlan(input: ReportInput): ReportModel {
  const { asOf } = input;
  const plan: BaselineItem[] = input.baseline?.items ?? snapshotFromWbs(input.wbs);
  const planById = new Map(plan.map((p) => [p.wbsId, p]));
  const l1 = input.wbs.filter((w) => w.level === 1).sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
  const sprintIds = new Set(input.sprints.map((s) => s.wbsId));

  const gantt: GanttRow[] = l1.map((w) => {
    const p = planById.get(w.id);
    const pl = planPct(p?.start ?? null, p?.end ?? null, asOf);
    return {
      key: w.id, label: c(`${w.code}. ${w.name}`, "wbs.l1", w.id), weight: c(w.weight, "wbs.l1", w.id),
      start: c(p?.start, "plan"), end: c(p?.end, "plan"), plan: c(pl, "plan"), actual: c(w.progress, "wbs.l1", w.id),
      verdict: c(verdict(pl, w.progress, p?.end ?? null, asOf), "plan"), isTotal: false, isSprint: sprintIds.has(w.id),
    };
  });
  const totPlan = weighted(gantt.map((g) => ({ weight: g.weight.value ?? 0, value: g.plan.value })));
  const totAct = weighted(l1.map((w) => ({ weight: w.weight, value: w.progress })));
  const totEnd = maxDay(gantt.map((g) => g.end.value));
  gantt.unshift({
    key: "total", label: c("전체 프로젝트", "wbs.l1"), weight: c(l1.reduce((s, w) => s + w.weight, 0), "wbs.l1"),
    start: c(minDay(gantt.map((g) => g.start.value)), "plan"), end: c(totEnd, "plan"), plan: c(totPlan, "plan"),
    actual: c(totAct, "wbs.l1"), verdict: c(verdict(totPlan, totAct, totEnd, asOf), "plan"), isTotal: true, isSprint: false,
  });

  const wbsById = new Map(input.wbs.map((w) => [w.id, w]));
  const phases = (input.setting?.phaseMap ?? []).filter((p) => p.wbsIds.length).map((p) => {
    const items = p.wbsIds.map((id) => ({ w: wbsById.get(id), b: planById.get(id) })).filter((x) => x.w);
    return {
      phase: p.phase, start: c(minDay(items.map((x) => x.b?.start ?? null)), "phase"), end: c(maxDay(items.map((x) => x.b?.end ?? null)), "phase"),
      progress: c(weighted(items.map((x) => ({ weight: x.w!.weight || 1, value: x.w!.progress }))), "phase"),
    };
  });

  const sprintStages = input.sprints.flatMap((s) => s.stages.filter((st) => st.name.trim()).map((st, k) => ({ key: `${s.wbsId}-${k}`, name: c(st.name.trim(), "sprint"), start: c(st.start, "sprint"), end: c(st.end, "sprint") })));

  const msWbs = milestoneWbs(input);
  const milestones = [
    ...msWbs.map((w) => ({ key: w.id, name: c(w.name, "milestone", w.id), date: c(planById.get(w.id)?.end ?? w.end, "milestone", w.id) })),
    ...input.sprints.map((s) => ({ key: "sprint-" + s.wbsId, name: c(`${s.stages.at(-1)?.name ?? wbsById.get(s.wbsId)?.name ?? "단기 프로젝트"} 마감`, "sprint"), date: c(s.deadline, "sprint") })),
  ].sort((a, b) => String(a.date.value).localeCompare(String(b.date.value)));

  // 단기 프로젝트 작업 · 영역
  const areaById = new Map(input.areas.map((a) => [a.id, a]));
  const topOf = (areaId: string | null) => { const a = areaId ? areaById.get(areaId) : undefined; return a ? (a.parentId ? areaById.get(a.parentId) ?? a : a) : undefined; };
  const sprintTasks = input.sprints.flatMap((s) => leavesUnder(input.wbs, s.wbsId));
  const taskStats = sprintTasks.map((w) => { const p = planById.get(w.id); return { w, areaId: input.wbsAreas[w.id] ?? null, plan: planPct(p?.start ?? null, p?.end ?? null, asOf), end: p?.end ?? null }; });
  const records = buildRecords(input, topOf);
  const openIssueTop = records.reportedIssues.map((i) => topOf(i.areaId)?.id).filter(Boolean) as string[];
  const stats = areaSummary(taskStats.map((t) => ({ areaId: topOf(t.areaId)?.id ?? null, plan: t.plan, actual: t.w.progress, end: t.end })), openIssueTop, asOf);
  const tops = input.areas.filter((a) => !a.parentId).sort((a, b) => a.order - b.order);
  const areaRows: AreaRow[] = [...tops.map((a) => a.id), ...(stats.has(null) ? [null] : [])].map((id) => {
    const st = stats.get(id);
    const iss = records.reportedIssues.filter((i) => (topOf(i.areaId)?.id ?? null) === id);
    const dis = records.reportedDiscussions.filter((d) => (topOf(d.areaId)?.id ?? null) === id);
    const name = id ? areaById.get(id)!.name : "미분류";
    const subs = id ? input.areas.filter((a) => a.parentId === id).sort((a, b) => a.order - b.order).map((a) => a.name).join(" · ") : "";
    return {
      areaId: id, name: c(name, "wbsArea"), subNames: c(subs, "wbsArea"), count: c(st?.count ?? 0, "wbsArea"),
      plan: c(st?.plan ?? null, "plan"), actual: c(st?.actual ?? null, "wbs.l1"), issueCount: c(iss.length, "issue.ext"),
      issues: c(iss.map((i) => i.code ?? "").join(", "), "issue.ext"), discussions: c(dis.map((d) => d.code).join(", "), "disc.ext"),
      verdict: c(st?.verdict ?? (iss.length ? "RISK" : null), "plan"),
    };
  });
  const sprintTaskRows: SprintTaskRow[] = taskStats.map((t) => {
    const top = topOf(t.areaId);
    const sub = t.areaId && top && top.id !== t.areaId ? areaById.get(t.areaId)?.name : "";
    return {
      key: t.w.id, area: c(top?.name ?? "미분류", "wbsArea", t.w.id), sub: c(sub ?? "", "wbsArea", t.w.id), code: c(t.w.code, "wbs.l1", t.w.id),
      name: c(t.w.name, "wbs.l1", t.w.id), end: c(t.end, "plan"), plan: c(t.plan, "plan"), actual: c(t.w.progress, "wbs.l1", t.w.id),
      verdict: c(verdict(t.plan, t.w.progress, t.end, asOf), "plan"),
    };
  }).sort((a, b) => tops.findIndex((x) => x.name === a.area.value) - tops.findIndex((x) => x.name === b.area.value) || String(a.code.value).localeCompare(String(b.code.value), undefined, { numeric: true }));

  // 주차별 누계 (현재 주 + 3)
  const weeks = input.projectStart ? Array.from({ length: Math.max(1, input.week + 3) }, (_, i) => i + 1) : [];
  const weekEnds = weeks.map((w) => addDays(input.weekEnd, (w - input.week) * 7));
  const l1Plan = plan.filter((p) => p.level === 1);
  const planSeries = weeklyPlanSeries(l1Plan, weekEnds);
  const act = new Map(input.weekActuals.map((a) => [a.week, a.value]));
  const actualCells = weeks.map((w) => (w === input.week && !act.has(w) ? c(totAct, "wbs.l1") : c(w <= input.week ? act.get(w) ?? null : null, "weeklyActual")));
  const rate = weeks.map((_, i) => { const a = actualCells[i].value; const p = planSeries[i]; return c(a !== null && p > 0 ? Math.round((a / p) * 1000) / 10 : null, "weeklyActual"); });

  const dl = input.sprints[0]?.deadline ?? null;
  const iso = isoWeek(input.weekEnd);
  return {
    meta: {
      projectId: input.projectId, asOf, title: c(input.setting?.title, "title"), week: c(input.projectStart ? input.week : null, "week"),
      isoWeek: c(`${iso.year}년 W${iso.week}`, "week"), weekRange: c(`${input.weekStart} ~ ${input.weekEnd}`, "week"),
      logo: c(input.setting?.logoPath, "logo"), dDay: c(dl ? dayDiff(asOf, dl) : null, "sprint"), baselineVersion: input.baseline?.version ?? null,
    },
    slide1: { phases, sprintStages, gantt, milestones, areas: areaRows, chart: { weeks, weekEnds, plan: planSeries.map((v) => c(v, "weeklyPlan")), actual: actualCells, rate } },
    slide2: { sprintTasks: sprintTaskRows, sprintName: c(input.sprints[0] ? wbsById.get(input.sprints[0].wbsId)?.name : null, "sprint") },
    ...records.slides,
  };
}


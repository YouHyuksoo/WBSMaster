/**
 * @file src/lib/progress-report/collect.ts
 * @description
 * 고객 진행보고 입력(ReportInput)을 DB 에서 모은다 (서버 전용). 계산은 하지 않고 build · checks 에 넘길 값만 만든다.
 *
 * 초보자 가이드:
 * 1. 주 범위는 주간 업무보고와 같은 프로젝트 주차 (프로젝트 시작일이 든 주의 월요일이 1주차)
 * 2. 날짜는 모두 KST 달력 날짜로 바꾼다
 * 3. 주간 업무보고는 그 주차 보고서 중 제출(SUBMITTED)된 것만 근거로 쓴다
 * 4. 보고서 주차 = 실적이 쌓인 주(월~금). 보고는 그다음 월요일에 하므로 지난 주차의 기준일은 그 주 금요일, 아직 진행 중인 주차만 오늘이다
 */

import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { toDay, toDayOrNull } from "./dates";
import { reportWeekDays } from "@/lib/report-calendar";
export { projectWeekOf } from "@/lib/report-calendar";
import type { Phase } from "./defaults";
import type { PlanDiff } from "./baseline";
import type { ReportInput, Solution } from "./input";
import type { ReportModel } from "./model";
import type { BaselineItem } from "./types";
import { parseSolutions } from "./solutions";

const LEVEL: Record<string, number> = { LEVEL1: 1, LEVEL2: 2, LEVEL3: 3, LEVEL4: 4 };

export async function collectReportInput(projectId: string, week: number, asOfIn?: string, db: Prisma.TransactionClient = prisma): Promise<ReportInput> {
  const project = await db.project.findUnique({ where: { id: projectId }, select: { startDate: true, endDate: true } });
  const projectStart = toDayOrNull(project?.startDate);
  const today = toDay(new Date());
  const { weekStart, weekEnd } = projectStart ? reportWeekDays(projectStart, week) : reportWeekDays(today);
  const asOf = asOfIn ?? (today >= weekStart && today <= weekEnd ? today : weekEnd);

  const [setting, baseline, wbs, sprints, areas, wbsAreas, issues, discussions, baselines, snaps, manuals, reports, previous] = await Promise.all([
    db.progressReportSetting.findUnique({ where: { projectId } }),
    db.progressBaseline.findFirst({ where: { projectId }, orderBy: { version: "desc" } }),
    db.wbsItem.findMany({ where: { projectId }, select: { id: true, code: true, name: true, level: true, parentId: true, startDate: true, endDate: true, weight: true, progress: true } }),
    db.progressSprint.findMany({ where: { projectId }, orderBy: { order: "asc" } }),
    db.progressArea.findMany({ where: { projectId } }),
    db.progressWbsArea.findMany({ where: { projectId }, select: { wbsId: true, areaId: true } }),
    db.issue.findMany({ where: { projectId }, include: { assignee: { select: { name: true } } } }),
    db.discussionItem.findMany({ where: { projectId } }),
    db.progressBaseline.findMany({ where: { projectId, version: { gt: 1 } }, orderBy: { version: "asc" }, select: { version: true, reason: true, decidedAt: true, meetingMinuteId: true, diff: true } }),
    db.progressReportSnapshot.findMany({ where: { projectId, weekNumber: { lt: week } }, select: { weekNumber: true, model: true } }),
    db.progressManualActual.findMany({ where: { projectId } }),
    db.weeklyReport.findMany({ where: { projectId, weekNumber: week, status: "SUBMITTED" }, include: { items: true, user: { select: { name: true } } } }),
    week > 1 ? db.weeklyReport.findMany({
      where: { projectId, weekNumber: week - 1, status: "SUBMITTED" },
      select: { userId: true, user: { select: { name: true } },
        items: { where: { type: "NEXT_PLAN" }, orderBy: { order: "asc" }, select: { id: true, title: true, linkedWbsId: true } } },
    }) : [],
  ]);

  const minuteIds = [...new Set([...discussions.map((d) => d.meetingMinuteId), ...baselines.map((b) => b.meetingMinuteId)].filter(Boolean) as string[])];
  const minutes = minuteIds.length ? await db.meetingMinute.findMany({ where: { id: { in: minuteIds } }, select: { id: true, code: true } }) : [];
  const minuteCode = (id: string | null) => (id ? minutes.find((m) => m.id === id)?.code ?? null : null);

  const actualFromSnap = (model: unknown): number | null => {
    const g = (model as { slide1?: { gantt?: { isTotal: boolean; actual: { value: number | null } }[] } })?.slide1?.gantt?.find((x) => x.isTotal);
    return g?.actual.value ?? null;
  };
  const weekActuals: ReportInput["weekActuals"] = [];
  for (const s of snaps) { const v = actualFromSnap(s.model); if (v !== null) weekActuals.push({ week: s.weekNumber, value: v, source: "snapshot" }); }
  for (const m of manuals) if (m.weekNumber < week && !weekActuals.some((a) => a.week === m.weekNumber)) weekActuals.push({ week: m.weekNumber, value: m.cumulativeActual, source: "manual" });

  // 확정한 계획을 기준으로 삼고, 확정본이 없는 주에는 제출한 차주 계획을 쓴다.
  const prior = (snaps.find(s => s.weekNumber === week - 1)?.model as unknown as ReportModel | undefined)?.slide5;
  const plans = previous.flatMap(r => r.items.map(item => ({
    ...item, code: "", ownerId: r.userId, ownerName: r.user.name,
  })));
  const byId = new Map(plans.map(p => [p.id, p]));
  const previousPlans = prior?.nextPlan?.map(row => {
    const item = byId.get(row.key);
    return { id: row.key, title: row.title.value ?? item?.title ?? "", code: row.code.value ?? "",
      ownerId: item?.ownerId, ownerName: item?.ownerName ?? null,
      linkedWbsId: prior.nextPlanSource === "wbs" ? row.key : item?.linkedWbsId ?? null };
  }) ?? plans;
  return {
    projectId, projectStart, projectEnd: toDayOrNull(project?.endDate), asOf, week, weekStart, weekEnd,
    setting: setting && {
      title: setting.title, logoPath: setting.logoPath, phaseMap: (setting.phaseMap as { phase: Phase; wbsIds: string[] }[] | null) ?? null,
      milestoneInclude: setting.milestoneInclude, milestoneExclude: setting.milestoneExclude,
    },
    baseline: baseline && { version: baseline.version, items: baseline.items as unknown as BaselineItem[] },
    wbs: wbs.map((w) => ({ id: w.id, code: w.code, name: w.name, level: LEVEL[w.level] ?? 4, parentId: w.parentId, start: toDayOrNull(w.startDate), end: toDayOrNull(w.endDate), weight: w.weight, progress: w.progress })),
    sprints: sprints.map((s) => ({ wbsId: s.wbsId, deadline: toDay(s.deadline), stages: ((s.stages as { name: string; start: string | null; end: string | null }[] | null) ?? []) })),
    areas: areas.map((a) => ({ id: a.id, name: a.name, parentId: a.parentId, order: a.order })),
    wbsAreas: Object.fromEntries(wbsAreas.map((x) => [x.wbsId, x.areaId])),
    issues: issues.map((i) => ({
      id: i.id, code: i.code, title: i.title, status: i.status, priority: i.priority, reportDate: toDay(i.reportDate), resolvedDate: toDayOrNull(i.resolvedDate),
      assigneeName: i.assignee?.name ?? null, areaId: i.areaId, impact: i.impact, blockedWbsIds: i.blockedWbsIds, solutions: parseSolutions(i.solutions) as Solution[],
      recommendedKey: i.recommendedKey, needsCustomerDecision: i.needsCustomerDecision, decisionDueDate: toDayOrNull(i.decisionDueDate), chosenKey: i.chosenKey,
    })),
    discussions: discussions.map((d) => ({
      id: d.id, code: d.code, title: d.title, status: d.status,
      options: Array.isArray(d.options) ? (d.options as { label?: string }[]).map((o) => o?.label ?? "").filter(Boolean) : [],
      decision: d.decision, reportDate: toDay(d.reportDate), dueDate: toDayOrNull(d.dueDate), resolvedDate: toDayOrNull(d.resolvedDate),
      areaId: d.areaId, reason: d.reason, participants: d.participants, meetingMinuteCode: minuteCode(d.meetingMinuteId),
    })),
    planChanges: baselines.map((b) => ({ version: b.version, reason: b.reason, decidedAt: toDayOrNull(b.decidedAt), meetingMinuteCode: minuteCode(b.meetingMinuteId), diff: (b.diff as unknown as PlanDiff[] | null) ?? [] })),
    weekActuals, previousPlans,
    weeklyItems: reports.flatMap((r) => r.items.map((it) => ({
      resultState: it.resultState, sourcePlanId: it.sourcePlanId, ownerId: r.userId, isCompleted: it.isCompleted,
      id: it.id, type: it.type, title: it.title, progress: it.progress, isAdditional: it.isAdditional, linkedWbsId: it.linkedWbsId,
      effortDays: it.effortDays, remarks: it.remarks, targetDate: toDayOrNull(it.targetDate), ownerName: r.user?.name ?? null,
    }))),
  };
}

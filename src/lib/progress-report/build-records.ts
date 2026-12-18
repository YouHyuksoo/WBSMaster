/**
 * @file src/lib/progress-report/build-records.ts
 * @description
 * 보고서 3 · 4장(전주 실적 · 계획에 없던 작업 · 금주 계획 · 이슈 · 협의 · 계획 변경)을 만든다. 모델 칸은 slide5(3장), slide3 · slide4(4장, 맨 뒤).
 *
 * 초보자 가이드:
 * 1. 이슈 · 협의는 보고 주차(월~금)에 열려 있거나 그 주에 결정된 건만
 * 2. 보고는 그다음 월요일에 한다: 전주 실적(thisWeek) = 직전 주 계획에 제출 실적을 연결한 목록, 금주 계획(nextPlan) = 같은 보고의 차주 계획, 없으면 보고일이 든 주(월~금)에 걸친 WBS 말단 작업 (nextPlanSource 로 구분)
 */

import { pairPlans } from "@/lib/weekly-carry";
import { getResultState, STATE_LABELS } from "@/lib/weekly-result";
import { nextReportWeek } from "@/lib/report-calendar";
import { describeDiff } from "./baseline";
import { c, leaves } from "./util";
import type { DiscussionIn, IssueIn, ReportInput } from "./input";
import type { DiscussionRow, IssueRow, ReportModel } from "./model";
import type { Day } from "./types";

type Area = ReportInput["areas"][number];
type TopOf = (areaId: string | null) => Area | undefined;

const CLOSED_ISSUE = new Set(["RESOLVED", "CLOSED", "WONT_FIX"]);
const OPEN_DISC = new Set(["DISCUSSING", "BLOCKED"]);
export const PRIORITY_LABEL: Record<string, string> = { CRITICAL: "긴급", HIGH: "높음", MEDIUM: "보통", LOW: "낮음" };
export const DISC_STATUS_LABEL: Record<string, string> = { DISCUSSING: "협의 중", BLOCKED: "보류", COMPLETED: "결정", CONVERTED_TO_REQUEST: "고객요청 변환", CONVERTED_TO_COOPERATION: "업무협조 변환" };

const inWeek = (d: Day | null, s: Day, e: Day) => !!d && d >= s && d <= e;
const md = (d: Day | null) => (d ? `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}` : "");

/** 영역 이름 ("인프라 · 프린터") */
export function areaLabel(areaId: string | null, areas: Area[]): string | null {
  const a = areaId ? areas.find((x) => x.id === areaId) : undefined;
  if (!a) return null;
  const p = a.parentId ? areas.find((x) => x.id === a.parentId) : undefined;
  return p ? `${p.name} · ${a.name}` : a.name;
}

export function isReportedIssue(i: IssueIn, s: Day, e: Day): boolean {
  return (!CLOSED_ISSUE.has(i.status) && i.reportDate <= e) || inWeek(i.resolvedDate, s, e);
}

export function isReportedDiscussion(d: DiscussionIn, s: Day, e: Day): boolean {
  return (OPEN_DISC.has(d.status) && d.reportDate <= e) || inWeek(d.resolvedDate, s, e);
}

export function buildRecords(input: ReportInput, topOf: TopOf) {
  const { weekStart: s, weekEnd: e, areas } = input;
  const reportedIssues = input.issues.filter((i) => isReportedIssue(i, s, e));
  const reportedDiscussions = input.discussions.filter((d) => isReportedDiscussion(d, s, e));
  const wbsById = new Map(input.wbs.map((w) => [w.id, w]));

  const issues: IssueRow[] = reportedIssues.map((i) => ({
    key: i.id, code: c(i.code, "issue.base", i.id), title: c(i.title, "issue.base", i.id), area: c(areaLabel(i.areaId, areas), "issue.ext", i.id),
    priority: c(PRIORITY_LABEL[i.priority] ?? i.priority, "issue.base", i.id), reportDate: c(i.reportDate, "issue.base", i.id),
    assignee: c(i.assigneeName, "issue.base", i.id), impact: c(i.impact, "issue.ext", i.id),
    decision: c(i.needsCustomerDecision ? (i.decisionDueDate ? `고객사 결정 필요 · ${md(i.decisionDueDate)}까지` : null) : "자체 처리", "issue.ext", i.id),
    solutions: i.solutions.map((o) => ({
      key: c(o.key, "issue.ext", i.id), content: c(o.content, "issue.ext", i.id), effort: c(o.effort ?? "", "issue.ext", i.id),
      scheduleImpact: c(o.scheduleImpact ?? "", "issue.ext", i.id), risk: c(o.risk ?? "", "issue.ext", i.id), recommended: o.key === i.recommendedKey,
    })),
  }));
  const byTop = new Map<string, number>();
  for (const i of reportedIssues) { const n = topOf(i.areaId)?.name ?? "미분류"; byTop.set(n, (byTop.get(n) ?? 0) + 1); }
  const blocked = [...new Set(reportedIssues.flatMap((i) => i.blockedWbsIds))].map((id) => wbsById.get(id)?.code).filter(Boolean);
  const need = reportedIssues.filter((i) => i.needsCustomerDecision).length;
  const summary = reportedIssues.length
    ? `총 ${reportedIssues.length}건 (${[...byTop].map(([n, k]) => `${n} ${k}`).join(" · ")}) 중 고객사 결정 필요 ${need}건 / 자체 처리 ${reportedIssues.length - need}건${blocked.length ? ` · 막힌 작업 ${blocked.length}건 (${blocked.join(", ")})` : ""}`
    : "보고할 이슈 없음";

  const discussions: DiscussionRow[] = reportedDiscussions.map((d) => ({
    key: d.id, code: c(d.code, "disc.base", d.id), area: c(areaLabel(d.areaId, areas), "disc.ext", d.id), title: c(d.title, "disc.base", d.id),
    reason: c(d.reason, "disc.ext", d.id), options: c(d.options.join(" / "), "disc.base", d.id), decision: c(d.decision ?? "", "disc.base", d.id),
    status: c(DISC_STATUS_LABEL[d.status] ?? d.status, "disc.base", d.id), dueDate: c(d.dueDate, "disc.base", d.id),
    participants: c(d.participants, "disc.ext", d.id), meeting: c(d.meetingMinuteCode ?? "", "disc.ext", d.id),
  }));
  const planChanges = input.planChanges.map((p) => ({
    key: "v" + p.version, date: c(p.decidedAt, "planChange"), content: c(p.diff.map(describeDiff).join("; "), "planChange"),
    reason: c(p.reason, "planChange"), meeting: c(p.meetingMinuteCode ?? "", "planChange"),
  }));

  const prev = input.weeklyItems.filter((w) => w.type === "PREVIOUS_RESULT");
  const { pairs, extra } = pairPlans(input.previousPlans ?? [], prev.filter(w => !w.isAdditional));
  const thisWeek = [
    ...pairs,
    ...extra.map(result => ({ plan: undefined, result })),
  ].map(({ plan, result }) => {
    const key = result?.id ?? plan!.id;
    const state = result ? getResultState(result) : "UNREPORTED";
    const wbsId = result?.linkedWbsId ?? plan?.linkedWbsId;
    const code = plan?.code || (wbsId ? wbsById.get(wbsId)?.code : null);
    return {
      key, code: c(code, "thisWeek", key), title: c(plan?.title ?? result?.title, "thisWeek", key),
      status: c(STATE_LABELS[state], "thisWeek", key),
      progress: c(state === "UNREPORTED" ? null : state === "COMPLETED" ? 100 : result?.progress, "thisWeek", key),
      owner: c(result?.ownerName ?? plan?.ownerName, "thisWeek", key),
    };
  });
  const unplannedItems = prev.filter((w) => w.isAdditional);
  const unplanned = unplannedItems.map((w) => ({ key: w.id, title: c(w.title, "unplanned", w.id), reason: c(w.remarks ?? "", "unplanned", w.id), effort: c(w.effortDays, "unplanned", w.id) }));
  const unplannedTotal = c(Math.round(unplannedItems.reduce((t, w) => t + (w.effortDays ?? 0), 0) * 10) / 10, "unplanned");

  const nextItems = input.weeklyItems.filter((w) => w.type === "NEXT_PLAN");
  const { start: ns, end: ne } = nextReportWeek(s, e);
  const nextPlan = nextItems.length
    ? nextItems.map((w) => ({ key: w.id, code: c(w.linkedWbsId ? wbsById.get(w.linkedWbsId)?.code : "", "nextPlan", w.id), title: c(w.title, "nextPlan", w.id), due: c(w.targetDate, "nextPlan", w.id) }))
    : leaves(input.wbs).filter((w) => w.start && w.end && w.start <= ne && w.end >= ns && w.progress < 100)
        .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }))
        .map((w) => ({ key: w.id, code: c(w.code, "nextPlan"), title: c(w.name, "nextPlan"), due: c(w.end, "nextPlan") }));

  const slides: Pick<ReportModel, "slide3" | "slide4" | "slide5"> = {
    slide3: { issues, summary: c(summary, "issue.base") },
    slide4: { discussions, planChanges },
    slide5: { thisWeek, unplanned, unplannedTotal, nextPlan, nextPlanSource: nextItems.length ? "weekly" : "wbs" },
  };
  return { reportedIssues, reportedDiscussions, slides };
}

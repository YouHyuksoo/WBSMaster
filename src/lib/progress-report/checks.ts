/**
 * @file src/lib/progress-report/checks.ts
 * @description
 * 빈 칸 점검(설계 4.6): 보고서를 만들 때마다 출처가 비었거나 규칙에 안 맞는 것을 "채울 것" 목록으로 낸다.
 *
 * 초보자 가이드:
 * 1. **BLOCK**(확정 막음): 비면 숫자가 틀리거나 근거를 댈 수 없는 것
 * 2. **WARN**(경고): 확정은 되지만 보고서에 "-" · "미분류"로 나가는 것
 * 3. 줄마다 넣는 곳 바로가기(href)를 붙인다
 * 4. 목록은 listOf 로 앞 10개만 적는다 (회귀: 작업 코드 202개가 한 문장에 다 나왔다)
 */

import { diffBaseline, snapshotFromWbs } from "./baseline";
import { isReportedDiscussion, isReportedIssue } from "./build-records";
import { fieldHref, type FieldKey } from "./fields";
import type { ReportInput } from "./input";
import { leavesUnder, listOf, milestoneWbs } from "./util";
import type { Check } from "./types";

/** 이보다 많으면 간트 마일스톤 글자가 겹친다 */
export const MAX_MILESTONES = 12;

export function runChecks(input: ReportInput): Check[] {
  const out: Check[] = [];
  const add = (level: Check["level"], field: FieldKey, message: string, ref?: string) => out.push({ level, field, message, href: fieldHref(field, ref) });
  const { weekStart: s, weekEnd: e } = input;

  if (!input.setting?.title?.trim()) add("BLOCK", "title", "보고서 제목이 없습니다. 모든 장 제목에 들어갑니다.");
  if (!input.projectStart) add("BLOCK", "week", "프로젝트 시작일이 없어 프로젝트 주차를 계산할 수 없습니다.");
  const l1 = input.wbs.filter((w) => w.level === 1);
  if (!l1.length) add("BLOCK", "wbs.l1", "WBS 대분류가 없습니다.");
  for (const w of l1) if (!w.start || !w.end) add("BLOCK", "wbs.l1", `WBS ${w.code}. ${w.name} 의 시작 · 종료일이 없어 계획 % 를 낼 수 없습니다.`, w.id);
  const wsum = l1.reduce((t, w) => t + w.weight, 0);
  if (l1.length && wsum !== 100) add("BLOCK", "wbs.l1", `WBS 대분류 가중치 합이 ${wsum} 입니다(100 이어야 전체 진도가 맞습니다).`);
  if (!input.setting?.phaseMap?.some((p) => p.wbsIds.length)) add("BLOCK", "phase", "단계 배치가 없습니다. 전체 일정의 단계 띠가 비어 나갑니다.");
  if (!input.sprints.length) add("BLOCK", "sprint", "단기 프로젝트와 마감일이 없습니다. D-day 와 영역별 현황을 낼 수 없습니다.");
  if (!input.areas.length) add("BLOCK", "wbsArea", "문제 영역 목록이 없습니다. 설정에서 초기값으로 만드세요.");

  for (const i of input.issues.filter((x) => isReportedIssue(x, s, e))) {
    const name = `${i.code ?? ""} ${i.title}`.trim();
    if (!i.areaId) add("BLOCK", "issue.ext", `이슈 ${name} 에 문제 영역이 없습니다.`, i.id);
    if (!i.solutions.length) add("BLOCK", "issue.ext", `이슈 ${name} 에 해결책이 없습니다.`, i.id);
    else if (!i.recommendedKey || !i.solutions.some((o) => o.key === i.recommendedKey)) add("BLOCK", "issue.ext", `이슈 ${name} 에 권장안이 없습니다.`, i.id);
    if (i.needsCustomerDecision && !i.decisionDueDate) add("BLOCK", "issue.ext", `이슈 ${name} 은 고객사 결정이 필요한데 결정 기한이 없습니다.`, i.id);
  }
  for (const d of input.discussions.filter((x) => isReportedDiscussion(x, s, e)))
    if (!d.areaId) add("BLOCK", "disc.ext", `협의 ${d.code} ${d.title} 에 문제 영역이 없습니다.`, d.id);

  if (!input.setting?.logoPath) add("WARN", "logo", "로고가 없습니다. 하단 로고 자리가 빈 채로 나갑니다.");
  const sprintTasks = input.sprints.flatMap((sp) => leavesUnder(input.wbs, sp.wbsId));
  const noArea = sprintTasks.filter((w) => !input.wbsAreas[w.id]);
  if (noArea.length) add("WARN", "wbsArea", `영역이 없는 단기 프로젝트 작업 ${noArea.length}개(${listOf(noArea.map((w) => w.code))})는 "미분류"로 나갑니다.`);
  const noDate = input.sprints.flatMap((sp) => sp.stages.filter((st) => st.name.trim() && (!st.start || !st.end)));
  if (noDate.length) add("WARN", "sprint", `시작 · 종료일이 없는 단기 프로젝트 단계 ${noDate.length}개(${listOf(noDate.map((st) => st.name.trim()))})는 간트 단계 띠에서 빠집니다.`);
  const missing = input.members.filter((m) => !m.submitted);
  if (missing.length) add("WARN", "thisWeek", `${input.week}주차 주간 업무보고 미제출: ${listOf(missing.map((m) => m.name))}`);
  const noEffort = input.weeklyItems.filter((w) => w.type === "PREVIOUS_RESULT" && w.isAdditional && w.effortDays == null);
  if (noEffort.length) add("WARN", "unplanned", `공수가 없는 계획에 없던 작업 ${noEffort.length}건은 공수 "-" 로 나갑니다.`);
  const have = new Set(input.weekActuals.map((a) => a.week));
  const gaps = Array.from({ length: Math.max(0, input.week - 1) }, (_, k) => k + 1).filter((w) => !have.has(w));
  if (gaps.length) add("WARN", "weeklyActual", `실적이 없는 지난 주차(${listOf(gaps.map(String))}주차)는 "-" 로 나갑니다.`);
  const ms = milestoneWbs(input);
  if (ms.length > MAX_MILESTONES) add("WARN", "milestone", `마일스톤이 ${ms.length}개입니다(하루짜리 말단 작업은 자동으로 들어감). 간트에서 글자가 겹치니 진행보고 설정 > 마일스톤에서 빼세요.`);
  if (!input.baseline) add("WARN", "plan", "계획 기준이 확정되지 않아 현재 WBS 로 계산합니다(보고서에 \"기준 확정 전\" 표시).");
  else if (diffBaseline(input.baseline.items, snapshotFromWbs(input.wbs)).length) add("WARN", "planChange", "기준에 반영하지 않은 WBS 변경이 있습니다.");
  if (input.week < 1 || (input.projectEnd && s > input.projectEnd)) add("WARN", "week", "프로젝트 기간 밖의 주차입니다.");
  return out;
}

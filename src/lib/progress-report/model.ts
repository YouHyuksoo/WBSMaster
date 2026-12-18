/**
 * @file src/lib/progress-report/model.ts
 * @description
 * buildReport 가 만드는 보고서 모델(ReportModel) 타입. 미리보기 · PPTX · 확정본이 모두 이 모양을 쓴다.
 *
 * 초보자 가이드:
 * 1. 표시 값은 모두 Cell(값 + 출처 키)
 * 2. 구조용 값(key · areaId · isTotal 등)만 Cell 이 아니다 — build.test 의 RAW_KEYS 에 있다
 * 3. slide5 는 보고서 3장에, slide3(이슈) · slide4(협의 · 계획 변경)는 맨 뒤 4장 한 장에 그린다 (칸 이름은 확정본에 저장돼 있어 그대로 둔다)
 */

import type { Phase } from "./defaults";
import type { Cell, Day, Verdict } from "./types";

export interface GanttRow {
  key: string;
  label: Cell<string>;
  weight: Cell<number>;
  start: Cell<Day>;
  end: Cell<Day>;
  plan: Cell<number>;
  actual: Cell<number>;
  verdict: Cell<Verdict>;
  isTotal: boolean;
  isSprint: boolean;
}

export interface AreaRow {
  areaId: string | null;
  name: Cell<string>;
  subNames: Cell<string>;
  count: Cell<number>;
  plan: Cell<number>;
  actual: Cell<number>;
  issues: Cell<string>;
  issueCount: Cell<number>;
  discussions: Cell<string>;
  verdict: Cell<Verdict>;
}

export interface SprintTaskRow {
  key: string;
  area: Cell<string>;
  sub: Cell<string>;
  code: Cell<string>;
  name: Cell<string>;
  end: Cell<Day>;
  plan: Cell<number>;
  actual: Cell<number>;
  verdict: Cell<Verdict>;
}

export interface IssueRow {
  key: string;
  code: Cell<string>;
  title: Cell<string>;
  area: Cell<string>;
  priority: Cell<string>;
  reportDate: Cell<Day>;
  assignee: Cell<string>;
  impact: Cell<string>;
  decision: Cell<string>;
  solutions: { key: Cell<string>; content: Cell<string>; effort: Cell<string>; scheduleImpact: Cell<string>; risk: Cell<string>; recommended: boolean }[];
}

export interface DiscussionRow {
  key: string;
  code: Cell<string>;
  area: Cell<string>;
  title: Cell<string>;
  reason: Cell<string>;
  options: Cell<string>;
  decision: Cell<string>;
  status: Cell<string>;
  dueDate: Cell<Day>;
  participants: Cell<string>;
  meeting: Cell<string>;
}

export interface ReportModel {
  meta: {
    projectId: string;
    asOf: Day;
    title: Cell<string>;
    week: Cell<number>;
    isoWeek: Cell<string>;
    weekRange: Cell<string>;
    logo: Cell<string>;
    dDay: Cell<number>;
    baselineVersion: number | null;
  };
  slide1: {
    phases: { phase: Phase; start: Cell<Day>; end: Cell<Day>; progress: Cell<number> }[];
    /** 단기 프로젝트 단계 띠 (설정의 단계 이름 · 시작 · 종료). 이 칸이 생기기 전 확정본에는 없다 */
    sprintStages?: { key: string; name: Cell<string>; start: Cell<Day>; end: Cell<Day> }[];
    gantt: GanttRow[];
    milestones: { key: string; name: Cell<string>; date: Cell<Day> }[];
    areas: AreaRow[];
    chart: { weeks: number[]; weekEnds: Day[]; plan: Cell<number>[]; actual: Cell<number>[]; rate: Cell<number>[] };
  };
  slide2: { sprintTasks: SprintTaskRow[]; sprintName: Cell<string> };
  slide3: { issues: IssueRow[]; summary: Cell<string> };
  slide4: { discussions: DiscussionRow[]; planChanges: { key: string; date: Cell<Day>; content: Cell<string>; reason: Cell<string>; meeting: Cell<string> }[] };
  slide5: {
    thisWeek: { key: string; code: Cell<string>; title: Cell<string>; status?: Cell<string>; progress: Cell<number>; owner: Cell<string> }[];
    unplanned: { key: string; title: Cell<string>; reason: Cell<string>; effort: Cell<number> }[];
    unplannedTotal: Cell<number>;
    nextPlan: { key: string; code: Cell<string>; title: Cell<string>; due: Cell<Day> }[];
    nextPlanSource: "weekly" | "wbs";
  };
}

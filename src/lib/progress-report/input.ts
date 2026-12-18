/**
 * @file src/lib/progress-report/input.ts
 * @description
 * collect 가 DB 에서 모아 buildReport · runChecks 에 넘기는 입력(ReportInput) 타입.
 *
 * 초보자 가이드:
 * 1. 날짜는 모두 KST 달력 날짜(YYYY-MM-DD)
 * 2. DB 를 모르는 순수 함수가 쓰므로 Prisma 타입을 쓰지 않는다
 */

import type { Phase } from "./defaults";
import type { PlanDiff } from "./baseline";
import type { BaselineItem, Day } from "./types";

export interface WbsNode {
  id: string;
  code: string;
  name: string;
  level: number;
  parentId: string | null;
  start: Day | null;
  end: Day | null;
  weight: number;
  progress: number;
}

export interface Solution {
  key: string;
  content: string;
  effort?: string;
  scheduleImpact?: string;
  risk?: string;
}

export interface IssueIn {
  id: string;
  code: string | null;
  title: string;
  status: string;
  priority: string;
  reportDate: Day;
  resolvedDate: Day | null;
  assigneeName: string | null;
  areaId: string | null;
  impact: string | null;
  blockedWbsIds: string[];
  solutions: Solution[];
  recommendedKey: string | null;
  needsCustomerDecision: boolean;
  decisionDueDate: Day | null;
  chosenKey: string | null;
}

export interface DiscussionIn {
  id: string;
  code: string;
  title: string;
  status: string;
  options: string[];
  decision: string | null;
  reportDate: Day;
  dueDate: Day | null;
  resolvedDate: Day | null;
  areaId: string | null;
  reason: string | null;
  participants: string | null;
  meetingMinuteCode: string | null;
}

export interface PreviousPlan {
  id: string;
  title: string;
  code: string;
  linkedWbsId: string | null;
  ownerName: string | null;
  ownerId?: string | null;
}

export interface WeeklyItemIn {
  resultState?: string | null;
  sourcePlanId?: string | null;
  isCompleted?: boolean;
  ownerId?: string;
  id: string;
  type: "PREVIOUS_RESULT" | "NEXT_PLAN";
  title: string;
  progress: number;
  isAdditional: boolean;
  linkedWbsId: string | null;
  effortDays: number | null;
  remarks: string | null;
  targetDate: Day | null;
  ownerName: string | null;
}

export interface ReportInput {
  projectId: string;
  projectStart: Day | null;
  projectEnd: Day | null;
  asOf: Day;
  week: number;
  weekStart: Day;
  weekEnd: Day;
  setting: {
    title: string | null;
    logoPath: string | null;
    phaseMap: { phase: Phase; wbsIds: string[] }[] | null;
    milestoneInclude: string[];
    milestoneExclude: string[];
  } | null;
  baseline: { version: number; items: BaselineItem[] } | null;
  wbs: WbsNode[];
  sprints: { wbsId: string; deadline: Day; stages: { name: string; start: Day | null; end: Day | null }[] }[];
  areas: { id: string; name: string; parentId: string | null; order: number }[];
  wbsAreas: Record<string, string>;
  issues: IssueIn[];
  discussions: DiscussionIn[];
  planChanges: { version: number; reason: string | null; decidedAt: Day | null; meetingMinuteCode: string | null; diff: PlanDiff[] }[];
  weekActuals: { week: number; value: number; source: "snapshot" | "manual" }[];
  previousPlans?: PreviousPlan[];
  weeklyItems: WeeklyItemIn[];
}

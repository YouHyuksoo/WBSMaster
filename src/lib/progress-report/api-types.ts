/**
 * @file src/lib/progress-report/api-types.ts
 * @description
 * 진행보고 API 응답 · 요청 타입 (화면 · api.ts · 훅이 같이 쓴다).
 *
 * 초보자 가이드:
 * 1. 서버 라우트(src/app/api/progress-report/*)의 응답 모양과 맞춘다
 */

import type { ReportModel } from "./model";
import type { Check } from "./types";
import type { PlanDiff } from "./baseline";
import type { Phase } from "./defaults";

export type ProgressRole = "PM" | "MEMBER" | "CUSTOMER";
export type RegenerationMode = "schedule" | "actuals";
export interface RegenerationRequest {
  week: number;
  confirmedAt: string;
  mode: RegenerationMode;
  revision?: string;
  reason?: string;
}
export interface RegenerationPreview {
  revision: string;
  dates: string[];
  actuals: string[];
  newVersion: number | null;
}
export interface SprintStage { name: string; start: string | null; end: string | null }
export interface SprintSetting { wbsId: string; deadline: string | null; stages: SprintStage[] }
export interface ProgressSettings {
  title: string;
  logoUrl: string | null;
  phaseMap: { phase: Phase; wbsIds: string[] }[];
  milestoneInclude: string[];
  milestoneExclude: string[];
  sprints: SprintSetting[];
  wbsAreas: Record<string, string>;
  saved: { setting: boolean; sprints: boolean };
}
export type ProgressSettingsUpdate = Partial<{
  title: string;
  phaseMap: { phase: Phase; wbsIds: string[] }[];
  milestoneInclude: string[];
  milestoneExclude: string[];
  sprints: { wbsId: string; deadline: string; stages: SprintStage[] }[];
  wbsAreas: { wbsId: string; areaId: string | null }[];
}>;
export interface AreaNode { id: string; name: string; children: { id: string; name: string }[] }
export interface AreaInput { id?: string; name: string; children: { id?: string; name: string }[] }
export interface ManualActuals { items: { weekNumber: number; cumulativeActual: number }[]; confirmedWeeks: number[] }
export interface BaselineStatus {
  current: { version: number; createdAt: string } | null;
  original: { version: number; createdAt: string } | null;
  pending: PlanDiff[];
  history: { version: number; reason: string | null; decidedAt: string | null; meetingMinuteId: string | null; diff: PlanDiff[] | null }[];
}
export interface InputStatus { week: number; members: { userId: string; name: string; submitted: boolean }[] }
export interface ReportResponse {
  role: ProgressRole;
  week: number;
  currentWeek: number | null;
  confirmedWeeks: number[];
  model?: ReportModel;
  checks?: Check[];
  confirmed?: { at: string; by: string | null } | null;
  error?: string;
}

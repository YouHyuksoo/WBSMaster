/**
 * @file src/app/dashboard/weekly-report/constants.ts
 * @description
 * 주간보고 관련 상수 정의 파일입니다.
 *
 * 초보자 가이드:
 * 1. **WORK_CATEGORIES**: 업무 카테고리 목록
 * 2. **REPORT_STATUS**: 보고서 상태
 * 3. **getProjectWeekInfo**: 프로젝트 주차와 월~금 보고 기간
 * 4. **getResultState**: 전주 실적 상태와 미입력 구분
 */

import { STATE_LABELS, type DisplayState } from "@/lib/weekly-result";
import { getProjectWeekInfo } from "@/lib/report-calendar";
import { toDay } from "@/lib/progress-report/dates";
import type { WorkCategory, ReportStatus } from "@/lib/api";

export { getProjectWeekInfo, getProjectWeekDateRange, getWeekDateRange, getISOWeekInfo } from "@/lib/report-calendar";

/** 업무 카테고리 목록 */
export const WORK_CATEGORIES: { value: WorkCategory; label: string; color: string }[] = [
  { value: "DOCUMENT", label: "문서작업", color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400" },
  { value: "ANALYSIS", label: "분석", color: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400" },
  { value: "DEVELOPMENT", label: "개발", color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" },
  { value: "DESIGN", label: "설계", color: "bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-400" },
  { value: "SUPPORT", label: "지원", color: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" },
  { value: "MEETING", label: "회의", color: "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400" },
  { value: "REVIEW", label: "검토", color: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400" },
  { value: "OTHER", label: "기타", color: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400" },
];

/** 보고서 상태 목록 */
export const REPORT_STATUS_MAP: Record<ReportStatus, { label: string; color: string }> = {
  DRAFT: { label: "작성 중", color: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400" },
  SUBMITTED: { label: "제출 완료", color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" },
};

export { getResultState, formatResultState, RESULT_STATES, type ResultState } from "@/lib/weekly-result";

export const RESULT_STATE_MAP: Record<DisplayState, { label: string; icon: string; color: string }> = {
  IN_PROGRESS: { label: STATE_LABELS.IN_PROGRESS, icon: "autorenew", color: "bg-blue-500/10 text-blue-600 dark:text-blue-400" },
  ADVANCED: { label: STATE_LABELS.ADVANCED, icon: "trending_up", color: "bg-cyan-500/10 text-cyan-700 dark:text-cyan-400" },
  HOLD: { label: STATE_LABELS.HOLD, icon: "pause_circle", color: "bg-amber-500/10 text-amber-700 dark:text-amber-400" },
  POSTPONED: { label: STATE_LABELS.POSTPONED, icon: "event_repeat", color: "bg-orange-500/10 text-orange-700 dark:text-orange-400" },
  DELAYED: { label: STATE_LABELS.DELAYED, icon: "warning", color: "bg-red-500/10 text-red-700 dark:text-red-400" },
  COMPLETED: { label: STATE_LABELS.COMPLETED, icon: "check_circle", color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" },
  UNREPORTED: { label: STATE_LABELS.UNREPORTED, icon: "help", color: "bg-slate-500/10 text-slate-600 dark:text-slate-400" },
};

/** 카테고리 값으로 정보 찾기 */
export function getCategoryInfo(value: WorkCategory) {
  return WORK_CATEGORIES.find((c) => c.value === value) || WORK_CATEGORIES[7];
}

/**
 * 날짜를 YYYY-MM-DD 형식으로 포맷
 */
export function formatDate(date: Date | string | null | undefined): string {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toISOString().split("T")[0];
}

/**
 * 날짜를 MM/DD (요일) 형식으로 포맷
 */
export function formatShortDate(date: Date | string | null | undefined): string {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  const days = ["일", "월", "화", "수", "목", "금", "토"];
  const day = toDay(d);
  const dow = new Date(day + "T00:00:00Z").getUTCDay();
  return formatMonthDay(d) + " (" + days[dow] + ")";
}

function formatMonthDay(date: Date): string {
  const [, month, day] = toDay(date).split("-");
  return Number(month) + "/" + Number(day);
}

/**
 * 주차 드롭다운 라벨 생성: "12주차 (3/30 ~ 4/3)"
 */
export function formatWeekOptionLabel(week: number, start: Date, end: Date): string {
  return `${week}주차 (${formatMonthDay(start)} ~ ${formatMonthDay(end)})`;
}

/**
 * 프로젝트의 총 주차 수 계산
 * @param projectStartDate 프로젝트 시작일
 * @param projectEndDate 프로젝트 종료일 (없으면 현재 날짜 기준)
 * @returns 총 주차 수
 */
export function getProjectTotalWeeks(
  projectStartDate: Date,
  projectEndDate?: Date
): number {
  const endDate = projectEndDate || new Date();
  const endWeekInfo = getProjectWeekInfo(endDate, projectStartDate);
  return Math.max(1, endWeekInfo.week);
}

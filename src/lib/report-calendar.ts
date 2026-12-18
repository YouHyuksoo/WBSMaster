/**
 * @file src/lib/report-calendar.ts
 * @description 주간 업무보고와 고객 진행보고에서 공유하는 한국 시간 기준 주차 계산.
 * 초보자 가이드:
 * 1. 프로젝트 시작일을 포함하는 주의 월요일이 1주차 시작이다.
 * 2. 보고 범위는 월~금이다. 토·일에도 주차 번호는 그대로이고 다음 월요일에 바뀐다.
 * 3. 프로젝트 시작일이 없을 때만 ISO 연도·주차를 쓴다.
 */
import { addDays, dayDiff, toDay } from "@/lib/progress-report/dates";
import { firstMonday, isoWeek } from "@/lib/progress-report/util";

export function projectWeekOf(projectStart: string, day: string): number {
  return Math.floor(dayDiff(firstMonday(projectStart), day) / 7) + 1;
}

export function reportWeekDays(anchor: string, week = 1) {
  const weekStart = addDays(firstMonday(anchor), (week - 1) * 7);
  return { weekStart, weekEnd: addDays(weekStart, 4) };
}

/** 실적 주의 월요일로부터 7일 뒤가 보고일이다. 예전 확정본은 당시 종료 요일을 유지한다. */
export function nextReportWeek(start: string, end: string) {
  return { start: addDays(start, 7), end: addDays(end, 7) };
}

function dateRange(anchor: string, week: number) {
  const { weekStart, weekEnd } = reportWeekDays(anchor, week);
  return {
    start: new Date(weekStart + "T00:00:00+09:00"),
    end: new Date(weekEnd + "T23:59:59.999+09:00"),
  };
}

export function getWeekDateRange(year: number, week: number) {
  return dateRange(String(year) + "-01-04", week);
}

export function getProjectWeekDateRange(projectStart: Date, week: number) {
  return dateRange(toDay(projectStart), week);
}

export function getISOWeekInfo(date: Date) {
  const { year, week } = isoWeek(toDay(date));
  const { start, end } = getWeekDateRange(year, week);
  return { year, week, weekStart: start, weekEnd: end };
}

export function getProjectWeekInfo(date: Date, projectStart: Date) {
  const day = toDay(date);
  const week = projectWeekOf(toDay(projectStart), day);
  const { start, end } = getProjectWeekDateRange(projectStart, week);
  return { year: Number(day.slice(0, 4)), week, weekStart: start, weekEnd: end };
}

/** 서버 저장과 자동 조회에서는 요청의 날짜 대신 같은 프로젝트 기준으로 계산한다. */
export function reportPeriod(projectStart: Date | null, year: number, week: number) {
  const { start, end } = projectStart
    ? getProjectWeekDateRange(projectStart, week)
    : getWeekDateRange(year, week);
  return { weekStart: start, weekEnd: end };
}

/** 예전 일요일 오후 시작과 월요일 시작 모두 주중을 기준으로 월~금으로 조회한다. */
export function withReportDates<T extends { weekStart: Date; weekEnd: Date }>(report: T) {
  const { start, end } = dateRange(addDays(toDay(report.weekStart), 3), 1);
  return { ...report, weekStart: start, weekEnd: end };
}

/** 이전 자료에는 일요일 시작도 있어 프로젝트에서는 주차 번호로 이월한다. */
export function previousReportWeek(start: Date | null, year: number, weekNumber: number) {
  if (start) return weekNumber > 1 ? { weekNumber: weekNumber - 1 } : null;
  const { weekStart } = reportPeriod(null, year, weekNumber);
  const info = isoWeek(addDays(toDay(weekStart), -7));
  return { year: info.year, weekNumber: info.week };
}

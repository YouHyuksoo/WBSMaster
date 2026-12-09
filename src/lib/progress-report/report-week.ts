/**
 * @file src/lib/progress-report/report-week.ts
 * @description
 * 보고서 주차 계산 도우미 (요청 주차 읽기 · 이번 주차).
 *
 * 초보자 가이드:
 * 1. week 를 안 주면 오늘이 든 프로젝트 주차
 * 2. 요청 주차는 inBounds 로 1 ~ 마지막 주차만 받는다
 */

import { prisma } from "@/lib/prisma";
import { toDay, toDayOrNull } from "./dates";
import { projectWeekOf } from "./collect";

/** 오늘이 든 프로젝트 주차 (시작일 없으면 null) */
export async function currentProjectWeek(projectId: string): Promise<number | null> {
  const p = await prisma.project.findUnique({ where: { id: projectId }, select: { startDate: true } });
  const s = toDayOrNull(p?.startDate);
  return s ? projectWeekOf(s, toDay(new Date())) : null;
}

/** 이 프로젝트에서 볼 수 있는 주차 범위: 1 ~ max(이번 주, 종료일 주차) */
export async function weekBounds(projectId: string): Promise<{ current: number | null; last: number | null }> {
  const p = await prisma.project.findUnique({ where: { id: projectId }, select: { startDate: true, endDate: true } });
  const s = toDayOrNull(p?.startDate);
  if (!s) return { current: null, last: null };
  const current = projectWeekOf(s, toDay(new Date()));
  const e = toDayOrNull(p?.endDate);
  // 시작 전 프로젝트도 1주차는 미리 볼 수 있게 1 이상 (회귀 방지)
  return { current, last: Math.max(1, current, e ? projectWeekOf(s, e) : current) };
}

/** 주차가 범위 안인가 (회귀: week=2000000 이면 길이 200만 배열을 만들어 서버가 75초 붙잡혔다) */
export function inBounds(week: number, b: { last: number | null }): boolean {
  return week >= 1 && b.last !== null && week <= b.last;
}

/** ?week= 값 (정수 아니면 null) */
export function parseWeek(v: string | null): number | null {
  if (!v) return null;
  const n = Number(v);
  return Number.isInteger(n) ? n : null;
}

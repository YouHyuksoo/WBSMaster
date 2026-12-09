/**
 * @file src/lib/progress-report/gantt-geom.ts
 * @description
 * 1장 간트 위치 계산 (미리보기 · PPTX 공용). 날짜 → 가로 위치(px), 월 머리, 주차 칸.
 *
 * 초보자 가이드:
 * 1. 가로 폭(기본 820px)이 프로젝트 첫 주 월요일 ~ 전체 종료일
 * 2. 전체 행(isTotal)의 시작 · 종료가 없으면 null
 */

import type { ReportModel } from "./model";
import { addDays, dayDiff } from "./dates";
import { firstMonday } from "./util";

export interface GanttGeom {
  px: (d: string) => number;
  span: (a: string, b: string) => number;
  weekW: number;
  nWeeks: number;
  months: { label: string; left: number; width: number }[];
}

export function ganttGeom(model: ReportModel, W = 820): GanttGeom | null {
  const total = model.slide1.gantt.find((g) => g.isTotal);
  const s = total?.start.value, e = total?.end.value;
  if (!s || !e) return null;
  const fm = firstMonday(s);
  const days = dayDiff(fm, e) + 1;
  const px = (d: string) => (Math.max(0, Math.min(days, dayDiff(fm, d))) / days) * W;
  const span = (a: string, b: string) => Math.max(2, px(addDays(b, 1)) - px(a));
  const months: GanttGeom["months"] = [];
  for (let d = fm; dayDiff(d, e) >= 0; ) {
    const [y, m] = d.split("-").map(Number);
    const next = `${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, "0")}-01`;
    const end = dayDiff(next, e) >= 0 ? addDays(next, -1) : e;
    months.push({ label: m === 1 ? `${y}.01` : `${String(m).padStart(2, "0")}월`, left: px(d), width: span(d, end) });
    d = next;
  }
  return { px, span, weekW: W / (days / 7), nWeeks: Math.ceil(days / 7), months };
}

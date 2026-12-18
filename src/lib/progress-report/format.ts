/**
 * @file src/lib/progress-report/format.ts
 * @description
 * 보고서 값 표시 규칙 (미리보기 · PPTX 공용).
 *
 * 초보자 가이드:
 * 1. 퍼센트는 정수 반올림 + "%"
 * 2. 날짜는 M/D (KST 날짜 문자열 기준)
 * 3. 판정 이름: OK 정상 · RISK 주의 · LATE 지연
 * 4. reportDates: 보고서 주차는 실적이 쌓인 주(월~금)다. 보고일은 그다음 월요일, 금주 계획은 보고일이 든 주(월~금)다
 */

import { nextReportWeek } from "@/lib/report-calendar";
import type { Day, Verdict } from "./types";

export const VERDICT_LABEL: Record<Verdict, string> = { OK: "정상", RISK: "주의", LATE: "지연" };

export function fmtPct(v: number): string {
  return `${Math.round(v)}%`;
}

export function fmtMd(d: Day): string {
  const [, m, day] = d.split("-");
  return `${Number(m)}/${Number(day)}`;
}

/** "MES 고도화 / 고객" + "진행 현황" → "MES 고도화 진행 현황 / 고객" */
export function slideTitle(title: string, section: string): string {
  const i = title.indexOf(" / ");
  return i < 0 ? `${title} ${section}` : `${title.slice(0, i)} ${section}${title.slice(i)}`;
}

/** 업로드 상대경로 → 화면 주소 */
export function logoUrl(path: string): string {
  return path.startsWith("/") || path.startsWith("http") ? path : `/api/uploads/${path}`;
}

export function fmtRange(a: Day | null, b: Day | null): string {
  return a && b ? `${fmtMd(a)}~${fmtMd(b)}` : "-";
}

const DOW = ["일", "월", "화", "수", "목", "금", "토"];
function dow(d: Day): string {
  const [y, m, day] = d.split("-").map(Number);
  return DOW[new Date(Date.UTC(y, m - 1, day)).getUTCDay()];
}

/**
 * 보고 주 범위("YYYY-MM-DD ~ YYYY-MM-DD", 월~금) → 보고일 · 전주 실적 기간 · 금주 계획 기간.
 * 예: 7주차(12/7 ~ 12/11) → 보고일 12/14(월), 전주 실적 12/7 ~ 12/11, 금주 계획 12/14 ~ 12/18
 */
export function reportDates(weekRange: string | null | undefined): { reportDay: string; resultRange: string; planRange: string } | null {
  const [s, e] = (weekRange ?? "").split(" ~ ");
  if (!s || !e) return null;
  const { start: day, end: planEnd } = nextReportWeek(s, e);
  return { reportDay: `${fmtMd(day)}(${dow(day)})`, resultRange: `${fmtMd(s)} ~ ${fmtMd(e)}`, planRange: `${fmtMd(day)} ~ ${fmtMd(planEnd)}` };
}

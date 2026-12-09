/**
 * @file src/lib/progress-report/format.ts
 * @description
 * 보고서 값 표시 규칙 (미리보기 · PPTX 공용).
 *
 * 초보자 가이드:
 * 1. 퍼센트는 정수 반올림 + "%"
 * 2. 날짜는 M/D (KST 날짜 문자열 기준)
 * 3. 판정 이름: OK 정상 · RISK 주의 · LATE 지연
 */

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

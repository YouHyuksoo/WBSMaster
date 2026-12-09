/**
 * @file src/lib/progress-report/types.ts
 * @description
 * 고객 진행보고의 공용 타입(기준 항목 · 칸 · 보고서 입력 · 보고서 모델 · 점검)을 정의한다.
 *
 * 초보자 가이드:
 * 1. **BaselineItem**: 계획 기준 스냅숏의 WBS 작업 한 줄
 * 2. **Cell**: 보고서 칸 하나. value 와 출처 키(field)를 같이 가진다
 * 3. **ReportInput**: collect 가 DB 에서 모은 값, **ReportModel**: buildReport 결과
 */

import type { FieldKey } from "./fields";

/** 날짜 문자열 (Asia/Seoul 달력 날짜, YYYY-MM-DD) */
export type Day = string;

/** 판정 */
export type Verdict = "OK" | "RISK" | "LATE";

/** 계획 기준 스냅숏의 WBS 작업 */
export interface BaselineItem {
  wbsId: string;
  code: string;
  name: string;
  level: number;
  parentId: string | null;
  start: Day | null;
  end: Day | null;
  weight: number;
}

/** 보고서 칸: 값 + 출처 키 (+ 넣는 곳 바로가기용 참조 id) */
export interface Cell<T = string | number> {
  value: T | null;
  field: FieldKey;
  ref?: string;
}

/** 빈 칸 점검 결과 한 줄 */
export interface Check {
  level: "BLOCK" | "WARN";
  field: FieldKey;
  message: string;
  href: string;
}

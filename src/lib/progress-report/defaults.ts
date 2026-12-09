/**
 * @file src/lib/progress-report/defaults.ts
 * @description
 * 고객 진행보고의 초기값(문제 영역 · 단계 배치 · 단기 프로젝트)을 모아 둔다.
 *
 * 초보자 가이드:
 * 1. **DEFAULT_AREAS**: 설정 화면 "초기값으로 만들기" 버튼이 만드는 영역 목록
 * 2. **DEFAULT_PHASE_CODES**: 4단계마다 기본으로 연결할 WBS 코드
 * 3. **DEFAULT_SPRINT_CODE**: 기본 단기 프로젝트(WBS 대분류 코드)
 */

/** 전체 일정 단계 */
export const PHASES = ["분석·설계", "개발", "테스트", "오픈"] as const;
export type Phase = (typeof PHASES)[number];

/** 문제 영역 초기값 (설계 4.2, 오빠 결정) */
export const DEFAULT_AREAS: { name: string; children?: string[] }[] = [
  { name: "설비" },
  { name: "인프라", children: ["네트워크", "프린터", "스캐너", "서버", "DB"] },
  { name: "OPCUA" },
  { name: "비즈니스프로세스" },
  { name: "기능구현" },
];

/** 단계 배치 초기값 (WBS 코드) */
export const DEFAULT_PHASE_CODES: Record<Phase, string[]> = {
  "분석·설계": ["1"],
  개발: ["4"],
  테스트: ["5.1", "5.2", "5.3"],
  오픈: ["5.4"],
};

/** 단기 프로젝트 초기값 (WBS 대분류 코드) */
export const DEFAULT_SPRINT_CODE = "3";

/** 단기 프로젝트 단계 이름 초기값 */
export const DEFAULT_SPRINT_STAGES = ["분석", "설계", "구현", "시연"];

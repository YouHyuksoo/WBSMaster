/**
 * @file src/lib/progress-report/fields.ts
 * @description
 * 고객 진행보고 출처 표(설계 4.6). 보고서의 모든 칸은 여기 있는 출처 키(field)를 가져야 하고, 키마다 "없을 때 넣는 곳" 바로가기가 있다.
 *
 * 초보자 가이드:
 * 1. 칸을 새로 만들면 먼저 여기에 출처를 적는다 (build.test 가 출처 없는 칸을 막는다)
 * 2. **href**: 채울 것 목록 · 미리보기 빈 칸을 누르면 가는 화면 (ref = 해당 건 id)
 */

type Href = (ref?: string) => string;
const settings = (panel: string): Href => () => `/dashboard/weekly-report?tab=settings&panel=${panel}`;
const withId = (base: string): Href => (ref) => (ref ? `${base}?id=${encodeURIComponent(ref)}` : base);

export const REPORT_FIELDS = {
  title: { label: "보고서 제목", source: "진행보고 설정 > 보고서 제목", href: settings("title") },
  week: { label: "주차 · 기간", source: "계산: 기준일 + 프로젝트 시작일", href: () => "/dashboard/projects" },
  logo: { label: "로고", source: "진행보고 설정 > 로고", href: settings("logo") },
  "wbs.l1": { label: "WBS 대분류 일정 · 가중치 · 실적", source: "WBS 대분류", href: () => "/dashboard/wbs" },
  plan: { label: "계획 % · 판정", source: "WBS 일정과 가중치", href: () => "/dashboard/wbs" },
  phase: { label: "단계 띠", source: "진행보고 설정 > 단계 배치", href: settings("phase") },
  sprint: { label: "단기 프로젝트 · D-day", source: "진행보고 설정 > 단기 프로젝트", href: settings("sprint") },
  milestone: { label: "마일스톤", source: "WBS 하루짜리 말단 작업 + 설정 더하기 · 빼기", href: settings("milestone") },
  wbsArea: { label: "작업 · 영역", source: "진행보고 설정 > 문제 영역 · 작업별 영역", href: settings("area") },
  weeklyPlan: { label: "주차별 누계 계획", source: "WBS 일정과 가중치", href: () => "/dashboard/wbs" },
  weeklyActual: { label: "주차별 누계 실적", source: "확정본, 없으면 수기 입력", href: settings("manual") },
  "issue.base": { label: "이슈 기본 정보", source: "이슈사항관리", href: withId("/dashboard/issues") },
  "issue.ext": { label: "이슈 영역 · 영향 · 해결책 · 결정", source: "이슈사항관리 (진행보고 칸)", href: withId("/dashboard/issues") },
  "disc.base": { label: "협의 기본 정보", source: "협의요청관리", href: withId("/dashboard/discussion-items") },
  "disc.ext": { label: "협의 영역 · 이유 · 참여 · 회의록", source: "협의요청관리 (진행보고 칸)", href: withId("/dashboard/discussion-items") },
  planChange: { label: "계획 변경", source: "계획 변경 기록", href: settings("baseline") },
  thisWeek: { label: "전주 실적", source: "직전 주 계획과 제출한 주간 업무보고 실적", href: () => "/dashboard/weekly-report?tab=report" },
  unplanned: { label: "계획에 없던 작업", source: "주간 업무보고 추가 업무 (비고 · 공수)", href: () => "/dashboard/weekly-report?tab=report" },
  nextPlan: { label: "금주 계획", source: "주간 업무보고 차주 계획, 없으면 WBS", href: () => "/dashboard/weekly-report?tab=report" },
} as const satisfies Record<string, { label: string; source: string; href: Href }>;

export type FieldKey = keyof typeof REPORT_FIELDS;

/** 출처 키 → 넣는 곳 주소 */
export function fieldHref(field: FieldKey, ref?: string): string {
  return REPORT_FIELDS[field].href(ref);
}

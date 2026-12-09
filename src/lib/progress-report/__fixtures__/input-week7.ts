/**
 * @file src/lib/progress-report/__fixtures__/input-week7.ts
 * @description
 * 테스트용 7주차 입력. 일정 · 진척은 설계 시안 v8 의 WBS 값, 이슈 · 협의는 예시(실명 없음).
 *
 * 초보자 가이드:
 * 1. 프로젝트 시작 2026-11-01 → 7주차 = 12/7~12/13, 기준일 12/9
 */

import type { ReportInput, WbsNode } from "../input";

const n = (id: string, code: string, name: string, level: number, parentId: string | null, start: string | null, end: string | null, weight: number, progress: number): WbsNode =>
  ({ id, code, name, level, parentId, start, end, weight, progress });

export const WBS: WbsNode[] = [
  n("w1", "1", "분석 · 설계", 1, null, "2026-11-01", "2026-12-22", 20, 76),
  n("w2", "2", "설비 TAG 협의", 1, null, "2026-11-08", "2026-12-04", 10, 48),
  n("w3", "3", "시연 개발", 1, null, "2026-12-01", "2026-12-24", 25, 43),
  n("w4", "4", "본개발", 1, null, "2026-12-28", "2027-01-31", 25, 0),
  n("w5", "5", "테스트 · 적용", 1, null, "2027-01-14", "2027-02-28", 15, 0),
  n("w6", "6", "관리 · 보고", 1, null, "2026-11-01", "2027-02-28", 5, 33),
  n("w31", "3.1", "기준정보 등록", 2, "w3", "2026-12-01", "2026-12-11", 1, 50),
  n("w34", "3.4", "설비 TAG 정의 및 배포", 2, "w3", "2026-12-01", "2026-12-08", 1, 85),
  n("w35", "3.5", "비전 설비 데이터 수집 · 처리", 2, "w3", "2026-12-10", "2026-12-16", 1, 30),
  n("w38", "3.8", "라벨 프린트 동작", 2, "w3", "2026-12-08", "2026-12-11", 1, 20),
  n("w37", "3.7", "인터락 모니터링", 2, "w3", "2026-12-07", "2026-12-18", 1, 35),
  n("w311", "3.11", "고객 시연", 2, "w3", "2026-12-21", "2026-12-24", 1, 20),
  n("w61", "6.1", "월간 진도 보고", 2, "w6", "2026-12-01", "2027-02-01", 1, 33),
  n("w62", "6.2", "킥오프 · 중간보고 · 완료보고", 2, "w6", "2026-11-03", "2026-11-03", 1, 33),
  n("w611", "6.1.1", "11월 월간 진도 보고", 3, "w61", "2026-12-01", "2026-12-01", 1, 100),
  n("w612", "6.1.2", "12월 월간 진도 보고", 3, "w61", "2027-01-04", "2027-01-04", 1, 0),
  n("w613", "6.1.3", "1월 월간 진도 보고", 3, "w61", "2027-02-01", "2027-02-01", 1, 0),
  n("w621", "6.2.1", "킥오프", 3, "w62", "2026-11-03", "2026-11-03", 1, 100),
  n("w622", "6.2.2", "중간보고", 3, "w62", "2026-12-28", "2026-12-28", 1, 0),
  n("w623", "6.2.3", "완료보고", 3, "w62", "2027-02-28", "2027-02-28", 1, 0),
];

export const AREAS: ReportInput["areas"] = [
  { id: "eq", name: "설비", parentId: null, order: 0 },
  { id: "inf", name: "인프라", parentId: null, order: 1 },
  { id: "inf-p", name: "프린터", parentId: "inf", order: 1 },
  { id: "op", name: "OPCUA", parentId: null, order: 2 },
  { id: "bp", name: "비즈니스프로세스", parentId: null, order: 3 },
  { id: "fn", name: "기능구현", parentId: null, order: 4 },
];

export function inputWeek7(over: Partial<ReportInput> = {}): ReportInput {
  return {
    projectId: "p1", projectStart: "2026-11-01", projectEnd: "2027-02-28", asOf: "2026-12-09", week: 7, weekStart: "2026-12-07", weekEnd: "2026-12-13",
    setting: { title: "MES 고도화 / 예시 고객", logoPath: "progress-report/p1/logo.png", phaseMap: [{ phase: "분석·설계", wbsIds: ["w1"] }, { phase: "개발", wbsIds: ["w4"] }], milestoneInclude: [], milestoneExclude: [] },
    baseline: null, wbs: WBS,
    sprints: [{ wbsId: "w3", deadline: "2026-12-24", stages: [{ name: "고객 시연", start: "2026-12-21", end: "2026-12-24" }] }],
    areas: AREAS, wbsAreas: { w31: "bp", w34: "op", w35: "eq", w38: "inf-p", w37: "fn", w311: "fn" },
    issues: [{
      id: "i1", code: "ISS-001", title: "TAG 주소 회신 지연", status: "OPEN", priority: "CRITICAL", reportDate: "2026-12-04", resolvedDate: null, assigneeName: "담당자 A",
      areaId: "eq", impact: "3.5 착수 불가", blockedWbsIds: ["w35"], solutions: [{ key: "A", content: "회신 대기" }, { key: "B", content: "받은 TAG 로만 시연" }],
      recommendedKey: "B", needsCustomerDecision: true, decisionDueDate: "2026-12-11", chosenKey: null,
    }],
    discussions: [{ id: "d1", code: "DIS-001", title: "시연 범위", status: "DISCUSSING", options: ["2라인", "1라인"], decision: null, reportDate: "2026-12-08", dueDate: "2026-12-12", resolvedDate: null, areaId: "bp", reason: "범위 확정 필요", participants: "고객사 · 지성", meetingMinuteCode: null }],
    planChanges: [], weekActuals: [1, 2, 3, 4, 5, 6].map((w, k) => ({ week: w, value: [0, 3.5, 8.6, 14.8, 20.9, 27.1][k], source: "manual" as const })),
    weeklyItems: [], members: [], ...over,
  };
}

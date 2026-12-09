/**
 * @file src/lib/progress-report/defaults.test.ts
 * @description
 * 진행보고 초기값이 설계와 같은지 검사한다.
 *
 * 초보자 가이드:
 * 1. 영역 · 단계 배치 값이 바뀌면 설계 문서도 같이 고친다
 */

import { describe, expect, it } from "vitest";
import { DEFAULT_AREAS, DEFAULT_PHASE_CODES, DEFAULT_SPRINT_CODE } from "./defaults";

describe("진행보고 초기값", () => {
  it("문제 영역 5개와 인프라 세부", () => {
    expect(DEFAULT_AREAS.map((a) => a.name)).toEqual(["설비", "인프라", "OPCUA", "비즈니스프로세스", "기능구현"]);
    expect(DEFAULT_AREAS[1].children).toEqual(["네트워크", "프린터", "스캐너", "서버", "DB"]);
  });
  it("단계 배치 · 단기 프로젝트", () => {
    expect(DEFAULT_PHASE_CODES).toEqual({ "분석·설계": ["1"], 개발: ["4"], 테스트: ["5.1", "5.2", "5.3"], 오픈: ["5.4"] });
    expect(DEFAULT_SPRINT_CODE).toBe("3");
  });
});

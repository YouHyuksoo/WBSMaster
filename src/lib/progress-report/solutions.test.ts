/**
 * @file src/lib/progress-report/solutions.test.ts
 * @description
 * 해결책 JSON 읽기 · 검사를 검사한다.
 *
 * 초보자 가이드:
 * 1. 잘못된 값은 버리고 예외를 내지 않는다
 */

import { describe, expect, it } from "vitest";
import { parseSolutions, validateIssueProgress } from "./solutions";

describe("solutions", () => {
  it("잘못된 값 · 빈 항목 · key 중복을 걸러 낸다", () => {
    expect(parseSolutions("x")).toEqual([]);
    expect(parseSolutions([{ key: "a", content: "대기" }, { key: "A", content: "중복" }, { key: "", content: "x" }, null, { key: "B", content: " " }]))
      .toEqual([{ key: "A", content: "대기", effort: "", scheduleImpact: "", risk: "" }]);
  });
  it("권장안 · 결정 기한 규칙", () => {
    const s = [{ key: "A", content: "x" }];
    expect(validateIssueProgress({ solutions: s, recommendedKey: "B" })).toBe("권장안이 해결책 목록에 없습니다.");
    expect(validateIssueProgress({ solutions: s, recommendedKey: "A", needsCustomerDecision: true })).toContain("결정 기한");
    expect(validateIssueProgress({ solutions: s, recommendedKey: "A", needsCustomerDecision: true, decisionDueDate: "2026-12-11" })).toBeNull();
  });
});

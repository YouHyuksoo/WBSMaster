/**
 * @file src/lib/progress-report/fields.test.ts
 * @description
 * 출처 표 모양을 검사한다.
 *
 * 초보자 가이드:
 * 1. 모든 출처는 앱 안 화면으로 간다
 */

import { describe, expect, it } from "vitest";
import { REPORT_FIELDS, fieldHref } from "./fields";

describe("REPORT_FIELDS", () => {
  it("설계 4.6 출처 표를 모두 가진다", () => {
    expect(Object.keys(REPORT_FIELDS).length).toBeGreaterThanOrEqual(19);
  });
  it("모든 바로가기는 /dashboard/ 로 시작", () => {
    for (const k of Object.keys(REPORT_FIELDS) as (keyof typeof REPORT_FIELDS)[]) {
      expect(fieldHref(k, "x")).toMatch(/^\/dashboard\//);
    }
  });
  it("이슈는 해당 건 id 로 간다", () => {
    expect(fieldHref("issue.ext", "abc")).toBe("/dashboard/issues?id=abc");
  });
});

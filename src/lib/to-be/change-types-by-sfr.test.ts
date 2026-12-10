/**
 * @file src/lib/to-be/change-types-by-sfr.test.ts
 * @description SFR 번호로 TO-BE 변화 유형을 모으는 규칙을 검사한다.
 *
 * 초보자 가이드:
 * 1. SFR 하나가 개선 · 신규 TO-BE 둘에 걸리면 둘 다
 */

import { describe, expect, it } from "vitest";
import { changeTypeIndex, changeTypesOf } from "./change-types-by-sfr";

const idx = changeTypeIndex([
  { sfrCodes: ["SFR-012"], changeType: "IMPROVE" },
  { sfrCodes: ["SFR-012", "SFR-027"], changeType: "NEW" },
  { sfrCodes: ["SFR-001"], changeType: "KEEP" },
  { sfrCodes: ["INR-008"], changeType: "IMPROVE", toBeManagementNo: "TB-041" },
]);

describe("changeTypesOf", () => {
  it("여러 TO-BE 에 걸리면 신규 → 개선 순으로 모두", () => expect(changeTypesOf("SFR-012", idx)).toEqual(["NEW", "IMPROVE"]));
  it("TO-BE 번호 · 다른 요구 번호(INR)로도 찾는다", () => {
    expect(changeTypesOf("TB-041", idx)).toEqual(["IMPROVE"]);
    expect(changeTypesOf("INR-008", idx)).toEqual(["IMPROVE"]);
  });
  it("하나만 걸리면 하나", () => expect(changeTypesOf("SFR-027", idx)).toEqual(["NEW"]));
  it("여러 번호 · 없는 번호 · 빈 값", () => {
    expect(changeTypesOf("SFR-001, SFR-027", idx)).toEqual(["NEW", "KEEP"]);
    expect(changeTypesOf("SFR-999", idx)).toEqual([]);
    expect(changeTypesOf(null, idx)).toEqual([]);
  });
});

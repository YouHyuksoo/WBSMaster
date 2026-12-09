/**
 * @file src/lib/progress-report/gantt-geom.test.ts
 * @description
 * 간트 마일스톤 이름 줄 나누기(milestoneLanes · labelWidth)를 검사한다.
 *
 * 초보자 가이드:
 * 1. 가까운 이름은 다른 줄, 먼 이름은 첫 줄
 */

import { describe, expect, it } from "vitest";
import { labelWidth, milestoneLanes } from "./gantt-geom";

describe("milestoneLanes", () => {
  it("운영 사례: 중간보고 12/28 과 12월 월간 진도 보고 1/4 는 다른 줄 (회귀: 글자가 겹쳤다)", () => {
    const a = "중간보고 12/28", b = "12월 월간 진도 보고 1/4";
    const lanes = milestoneLanes([{ x: 400, w: labelWidth(a) }, { x: 446, w: labelWidth(b) }]);
    expect(lanes).toEqual([0, 1]);
  });
  it("멀리 떨어지면 모두 첫 줄, 입력 순서대로 돌려준다", () => {
    expect(milestoneLanes([{ x: 600, w: 60 }, { x: 100, w: 60 }, { x: 350, w: 60 }])).toEqual([0, 0, 0]);
  });
  it("세 줄을 넘으면 가장 먼저 끝나는 줄에 넣는다", () => {
    const lanes = milestoneLanes([0, 10, 20, 30].map((x) => ({ x, w: 80 })));
    expect(lanes.slice(0, 3)).toEqual([0, 1, 2]);
    expect(lanes[3]).toBe(0);
  });
  it("한글은 영문 · 숫자보다 넓게 잰다", () => {
    expect(labelWidth("가나")).toBe(20);
    expect(labelWidth("12")).toBe(12);
  });
});

/**
 * @file src/lib/progress-report/gantt-geom.test.ts
 * @description
 * 간트 마일스톤 이름 줄 나누기(milestoneLanes · labelWidth)와 단기 프로젝트 단계 띠(stageBands · bandLabel)를 검사한다.
 *
 * 초보자 가이드:
 * 1. 가까운 이름은 다른 줄, 먼 이름은 첫 줄
 * 2. 단계 띠는 시작 · 종료일이 둘 다 있는 단계만, 좁은 띠에는 이름만
 */

import { describe, expect, it } from "vitest";
import { buildReport } from "./build";
import { inputWeek7 } from "./__fixtures__/input-week7";
import { bandLabel, labelWidth, milestoneLanes, stageBands } from "./gantt-geom";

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

describe("단기 프로젝트 단계 띠", () => {
  const sprints = [{ wbsId: "w3", deadline: "2026-12-24", stages: [{ name: "분석", start: "2026-12-01", end: "2026-12-05" }, { name: "설계", start: "2026-12-06", end: null }, { name: "시연", start: "2026-12-21", end: "2026-12-24" }] }];
  it("시작 · 종료일이 둘 다 있는 단계만 그린다", () => {
    expect(stageBands(buildReport(inputWeek7({ sprints }))).map((s) => s.name)).toEqual(["분석", "시연"]);
  });
  it("칸이 없는 옛 확정본은 빈 목록 (예외 없음)", () => {
    const model = buildReport(inputWeek7());
    delete model.slide1.sprintStages;
    expect(stageBands(model)).toEqual([]);
  });
  it("넓은 띠는 이름 + 기간, 좁은 띠는 이름만", () => {
    expect(bandLabel("분석", "12/1~12/5", 200)).toBe("분석 12/1~12/5");
    expect(bandLabel("분석", "12/1~12/5", 40)).toBe("분석");
  });
});

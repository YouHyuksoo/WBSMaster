/**
 * @file src/lib/progress-report/carry.test.ts
 * @description 이전 계획을 빠짐없이 전주 실적에 표시하고 미입력과 실제 실적을 구분한다.
 * 초보자 가이드:
 * 1. 계획 5건, 제출 3건과 별도 추가 업무 1건을 대조한다.
 */
import { expect, it } from "vitest";
import { pairPlans } from "@/lib/weekly-carry";
import { resultUpdate, STATE_LABELS } from "@/lib/weekly-result";
import { buildReport } from "./build";
import { inputWeek7 } from "./__fixtures__/input-week7";

it("직전 확정 계획 5건에 미연결 실적도 합치고 미보고는 확인 필요로 남긴다", () => {
  const previousPlans = ["절곡", "시연", "비전", "광폭", "라벨"].map((title, i) =>
    ({ id: "p" + i, title, ownerName: "담당", code: "", linkedWbsId: null }));
  const weeklyItems = ["비전", "절곡", "광폭", "추가"].map((title, i) => ({
    id: "r" + i, title, type: "PREVIOUS_RESULT" as const, progress: i ? 70 : 50, isAdditional: i === 3,
    ownerName: "담당", linkedWbsId: i ? null : "w1", effortDays: null, remarks: null, targetDate: null,
  }));
  const { thisWeek, unplanned } = buildReport(inputWeek7({ previousPlans, weeklyItems })).slide5;
  expect(thisWeek.map(r => r.title.value)).toEqual(previousPlans.map(p => p.title));
  expect(thisWeek.map(r => r.progress.value)).toEqual([70, null, 50, 70, null]);
  expect(thisWeek.map(r => r.status?.value)).toEqual(["진척", "확인 필요", "진척", "진척", "확인 필요"]);
  expect(unplanned.map(r => r.title.value)).toEqual(["추가"]);
});

it("같은 이름도 담당자와 원계획 식별자를 우선하고 한 실적은 한 번만 쓴다", () => {
  const plans = ["a", "b", "c", "d"].map((id, i) => ({ id, title: "배포", ownerId: i === 0 ? "u1" : "u2" }));
  const submitted = [{ title: "배포", ownerId: "u2" }, { title: "수정한 제목", ownerId: "u2", sourcePlanId: "b" }];
  const { pairs, extra } = pairPlans(plans, submitted);
  expect(pairs.map(p => p.result)).toEqual([undefined, submitted[1], submitted[0], undefined]);
  expect(extra).toEqual([]);
});

it("진행중과 진척은 같은 진행률에서도 각각 저장한다", () => {
  for (const resultState of Object.keys(STATE_LABELS)) {
    const result = resultUpdate({ resultState, progress: 60 });
    expect(result?.resultState).toBe(resultState);
    expect(result?.progress).toBe(resultState === "COMPLETED" ? 100 : resultState === "UNREPORTED" ? 0 : 60);
  }
  expect(resultUpdate({ resultState: "unknown" })).toBeNull();
  expect(resultUpdate({ progress: 100 }, { resultState: "HOLD", progress: 60 })?.resultState).toBe("COMPLETED");
});

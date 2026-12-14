/**
 * @file scripts/progress-snapshot-estimate.test.ts
 * @description
 * 지난 주차 실적 추정 규칙 검사.
 *
 * 초보자 가이드:
 * 1. 작업마다 min(기준일 계획 %, 지금 실적)
 * 2. 시작 전 · 계획 날짜 없는 작업은 0
 * 3. 앞 주차 누계는 넘겨준 값만 (자기 주차 이후 값은 버린다)
 */

import { describe, expect, it } from "vitest";
import { inputWeek7 } from "../src/lib/progress-report/__fixtures__/input-week7";
import { snapshotFromWbs } from "../src/lib/progress-report/baseline";
import type { WbsNode } from "../src/lib/progress-report/input";
import { estimatePastInput } from "./progress-snapshot-estimate";

const node = (id: string, start: string | null, end: string | null, progress: number): WbsNode => ({ id, code: id, name: id, level: 1, parentId: null, start, end, weight: 1, progress });

describe("estimatePastInput", () => {
  const wbs = [
    node("done", "2026-11-01", "2026-11-10", 80),
    node("half", "2026-11-11", "2026-11-20", 90),
    node("later", "2026-12-01", "2026-12-10", 30),
    node("nodate", null, null, 40),
    node("slow", "2026-11-01", "2026-11-10", 10),
  ];
  const input = { ...inputWeek7(), week: 3, asOf: "2026-11-15", baseline: null, wbs };

  it("작업마다 계획 % 와 지금 실적 중 작은 값", () => {
    const out = estimatePastInput(input, []);
    expect(Object.fromEntries(out.wbs.map((w) => [w.id, w.progress]))).toEqual({ done: 80, half: 50, later: 0, nodate: 0, slow: 10 });
  });
  it("계획 기준이 있으면 WBS 날짜가 아니라 기준 날짜로 잰다", () => {
    const baseline = { version: 1, items: snapshotFromWbs([node("half", "2026-11-01", "2026-11-10", 0)]) };
    const out = estimatePastInput({ ...input, baseline }, []);
    expect(out.wbs.find((w) => w.id === "half")!.progress).toBe(90);
    expect(out.wbs.find((w) => w.id === "done")!.progress).toBe(0);
  });
  it("앞 주차 누계만 넣고 입력은 바꾸지 않는다", () => {
    const out = estimatePastInput(input, [{ week: 1, value: 2 }, { week: 2, value: 7.5 }, { week: 3, value: 9 }]);
    expect(out.weekActuals).toEqual([{ week: 1, value: 2, source: "snapshot" }, { week: 2, value: 7.5, source: "snapshot" }]);
    expect(input.wbs.find((w) => w.id === "half")!.progress).toBe(90);
  });
});

/**
 * @file src/lib/progress-report/baseline.test.ts
 * @description
 * 계획 기준 차이 계산을 검사한다.
 *
 * 초보자 가이드:
 * 1. wbsId 로 맞추므로 코드만 바뀐 이동은 변경이 아니다
 */

import { describe, expect, it } from "vitest";
import { describeDiff, diffBaseline } from "./baseline";
import type { BaselineItem } from "./types";

const item = (o: Partial<BaselineItem> = {}): BaselineItem => ({ wbsId: "w1", code: "3.11", name: "고객 시연", level: 2, parentId: "p", start: "2026-12-21", end: "2026-12-24", weight: 1, ...o });

describe("diffBaseline", () => {
  it("같으면 빈 목록", () => expect(diffBaseline([item()], [item()])).toEqual([]));
  it("종료일 변경은 DATE 1건", () => {
    const d = diffBaseline([item()], [item({ end: "2026-12-23" })]);
    expect(d.map((x) => x.kind)).toEqual(["DATE"]);
    expect(describeDiff(d[0])).toContain("→ 2026-12-21~2026-12-23");
  });
  it("추가 · 삭제", () => {
    expect(diffBaseline([item()], [item(), item({ wbsId: "w2", code: "3.12" })]).map((x) => x.kind)).toEqual(["ADDED"]);
    expect(diffBaseline([item()], []).map((x) => x.kind)).toEqual(["REMOVED"]);
  });
  it("코드만 바뀐 이동은 변경 아님", () => expect(diffBaseline([item()], [item({ code: "3.12" })])).toEqual([]));
});

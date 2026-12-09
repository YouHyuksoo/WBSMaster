/**
 * @file src/lib/progress-report/pick.test.ts
 * @description
 * 내 이번 주 WBS 후보 고르기를 검사한다.
 *
 * 초보자 가이드:
 * 1. 남의 작업 · 상위 작업 · 완료 · 기간 밖은 빠진다
 */

import { describe, expect, it } from "vitest";
import { pickableWbs } from "./pick";

const w = (o: Record<string, unknown>) => ({ id: "x", code: "3.1", name: "A", progress: 10, startDate: "2026-12-01T00:00:00Z", endDate: "2026-12-11T00:00:00Z", hasChildren: false, assignees: [{ id: "me" }], ...o });

describe("pickableWbs", () => {
  it("내 담당 · 말단 · 이번 주 겹침 · 미완료만", () => {
    const r = pickableWbs([
      w({ id: "a", code: "3.10" }), w({ id: "b", code: "3.2" }), w({ id: "c", assignees: [{ id: "other" }] }),
      w({ id: "d", hasChildren: true }), w({ id: "e", progress: 100 }), w({ id: "f", startDate: "2026-12-14", endDate: "2026-12-16" }),
    ], "me", "2026-12-07", "2026-12-13");
    expect(r.map((x) => x.id)).toEqual(["b", "a"]);
  });
});

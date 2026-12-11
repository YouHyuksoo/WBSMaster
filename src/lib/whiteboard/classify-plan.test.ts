/**
 * @file src/lib/whiteboard/classify-plan.test.ts
 * @description 분류 실행에 보낼 내용 고르기 · 대체(SUPERSEDED) 판단 테스트입니다.
 * 초보자 가이드: 글은 실행당 60,000자, 그림은 8장까지 보내고 잘린 것은 notes 에 남긴다.
 *   늦게 시작한 실행과 근거 조각이 겹치는 후보는 대체됨으로 저장한다.
 */
import { describe, expect, it } from "vitest";
import { MAX_RUN_IMAGES, MAX_RUN_TEXT, markCandidates, planRunInput, supersededPieceIds } from "./classify-plan";

const text = (id: string, n: number) => ({ id, kind: "TEXT", text: "가".repeat(n), fileName: null, storageKey: null });
const image = (id: string) => ({ id, kind: "IMAGE", text: null, fileName: id + ".png", storageKey: "private/whiteboard/" + id + ".png" });

describe("planRunInput", () => {
  it("글 합계가 상한을 넘으면 넘친 조각을 자르고 notes 에 남긴다", () => {
    const plan = planRunInput([text("a", MAX_RUN_TEXT - 10), text("b", 100), text("c", 5)], true);
    expect(plan.texts.find((t) => t.id === "b")!.text.length).toBe(10);
    expect(plan.texts.find((t) => t.id === "c")).toBeUndefined();
    expect(plan.notes).toEqual([
      { pieceId: "b", reason: "글이 길어 앞부분만 보냄" },
      { pieceId: "c", reason: "글 상한(60,000자)을 넘어 보내지 못함" },
    ]);
  });

  it("그림을 못 받는 설정이면 그림은 보내지 않고 읽지 못한 그림으로 표시한다", () => {
    const plan = planRunInput([image("i1"), text("a", 10)], false);
    expect(plan.images).toEqual([]);
    expect(plan.unreadImageIds).toEqual(["i1"]);
  });

  it("그림은 실행당 8장까지", () => {
    const imgs = Array.from({ length: MAX_RUN_IMAGES + 1 }, (_, i) => image("i" + i));
    const plan = planRunInput(imgs, true);
    expect(plan.images).toHaveLength(MAX_RUN_IMAGES);
    expect(plan.unreadImageIds).toEqual(["i" + MAX_RUN_IMAGES]);
  });
});

describe("supersededPieceIds / markCandidates", () => {
  it("나중에 시작한 실행과 겹치는 조각만 대체 대상", () => {
    expect(supersededPieceIds(["p1", "p2"], [{ pieceIds: ["p2", "p9"] }])).toEqual(["p2"]);
    expect(supersededPieceIds(["p1"], [])).toEqual([]);
  });

  it("겹치는 근거가 있는 후보는 SUPERSEDED, 아니면 PENDING. 읽지 못한 그림 근거면 imageUnread", () => {
    const parsed = [
      { type: "FIELD_ISSUE" as const, title: "A", fields: {}, sources: [{ pieceId: "p1" }, { pieceId: "p2" }] },
      { type: "TASK" as const, title: "B", fields: {}, sources: [{ pieceId: "p1" }] },
      { type: "TASK" as const, title: "C", fields: {}, sources: [{ pieceId: "i1" }] },
    ];
    const marked = markCandidates(parsed, { superseded: ["p2"], unreadImageIds: ["i1"] });
    expect(marked.map((m) => [m.title, m.status, m.discardReason, m.imageUnread])).toEqual([
      ["A", "DISCARDED", "SUPERSEDED", false],
      ["B", "PENDING", null, false],
      ["C", "PENDING", null, true],
    ]);
  });
});

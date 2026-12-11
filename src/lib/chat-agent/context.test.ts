/**
 * @file src/lib/chat-agent/context.test.ts
 * @description
 * 최근 대화 맥락 로더 테스트입니다. prisma 는 목입니다.
 *
 * 초보자 가이드:
 * - 같은 사용자·프로젝트의 최근 6턴(12메시지)을 오래된 순으로 돌려준다.
 * - 이전 답에 도구 요약이 있으면 "[이전 조회: ...]" 를 앞에 붙여 "그중 ..." 을 이해하게 한다.
 * - 확인 카드가 붙은 답은 "[이전 제안 · 등록 완료: ...]" 로 처리 상태를 붙이고, 등록 초안 근거는 마지막 제안 뒤 입력만 준다.
 *   (2026-12-08 회귀: 등록 완료된 WBS 가 다음 요청의 제안에 다시 들어가 두 번 등록됐다)
 */

import { describe, expect, it, vi } from "vitest";
import { loadAgentContext, loadConversation } from "./context";

function rows(n: number) {
  // 최신순으로 돌려주는 DB 를 흉내 (createdAt desc)
  return Array.from({ length: n }, (_, i) => {
    const k = n - i;
    return { role: k % 2 ? "user" : "assistant", content: `m${k}`, toolSummary: null as unknown, createdAt: new Date(2026, 10, 9, 0, k) };
  });
}

describe("loadConversation", () => {
  it("returns last 6 turns oldest first", async () => {
    const findMany = vi.fn(async () => rows(12));
    const msgs = await loadConversation({ chatHistory: { findMany } } as never, "u1", "p1");
    expect(msgs).toHaveLength(12);
    expect(msgs[0].content).toBe("m1");
    expect(msgs[11].content).toBe("m12");
    expect((findMany.mock.calls[0] as unknown as [{ take: number }])[0].take).toBe(12);
  });

  it("scopes by user and project", async () => {
    const findMany = vi.fn(async () => []);
    await loadConversation({ chatHistory: { findMany } } as never, "u1", "p1");
    expect((findMany.mock.calls[0] as unknown as [{ where: unknown }])[0].where).toEqual({ userId: "u1", projectId: "p1" });
  });

  it("prepends tool summary", async () => {
    const findMany = vi.fn(async () => [
      { role: "assistant", content: "열린 이슈는 6건입니다.", toolSummary: [{ tool: "list_issues", summary: "이슈 6건: ISS-008, ISS-010" }], createdAt: new Date() },
      { role: "user", content: "열린 이슈 보여줘", toolSummary: null, createdAt: new Date(Date.now() - 1000) },
    ]);
    const msgs = await loadConversation({ chatHistory: { findMany } } as never, "u1", "p1");
    expect(msgs[1].content.startsWith("[이전 조회: 이슈 6건: ISS-008, ISS-010]")).toBe(true);
    expect(msgs[1].role).toBe("assistant");
  });

  it("marks a confirmed proposal as done instead of a lookup", async () => {
    const t = (s: number) => new Date(2026, 11, 7, 0, 0, s);
    // 최신순 (createdAt desc)
    const findMany = vi.fn(async () => [
      { role: "assistant", content: "아래 내용으로 진행할까요?", toolSummary: [{ tool: "propose_create_record", summary: "WBS 등록: 항목명 A" }], createdAt: t(2), pendingActionId: "act-1", intakeDraftId: null },
      { role: "user", content: "A 를 WBS 에 등록해", toolSummary: null, createdAt: t(1), pendingActionId: null, intakeDraftId: null },
    ]);
    const actions = vi.fn(async () => [{ id: "act-1", status: "CONFIRMED", summary: "WBS 등록: 항목명 A" }]);
    const msgs = await loadConversation({ chatHistory: { findMany }, chatPendingAction: { findMany: actions } } as never, "u1", "p1");
    expect(msgs[1].content).toBe("[이전 제안 · 등록 완료: WBS 등록: 항목명 A]\n아래 내용으로 진행할까요?");
    expect((actions.mock.calls[0] as unknown as [{ where: unknown }])[0].where).toEqual({ id: { in: ["act-1"] }, userId: "u1" });
  });

  it("gives only user inputs after the last proposal as intake sources", async () => {
    const t = (s: number) => new Date(2026, 11, 7, 0, 0, s);
    const findMany = vi.fn(async () => [
      { role: "user", content: "B 도 등록해", toolSummary: null, createdAt: t(5), pendingActionId: null, intakeDraftId: null },
      { role: "assistant", content: "B 는 어느 단계인가요?", toolSummary: [], createdAt: t(4), pendingActionId: null, intakeDraftId: null },
      { role: "user", content: "B 관련 자료", toolSummary: null, createdAt: t(3), pendingActionId: null, intakeDraftId: null },
      { role: "assistant", content: "아래 내용으로 진행할까요?", toolSummary: [], createdAt: t(2), pendingActionId: "act-1", intakeDraftId: null },
      { role: "user", content: "A 를 등록해", toolSummary: null, createdAt: t(1), pendingActionId: null, intakeDraftId: null },
    ]);
    const actions = vi.fn(async () => [{ id: "act-1", status: "CONFIRMED", summary: "A 등록" }]);
    const ctx = await loadAgentContext({ chatHistory: { findMany }, chatPendingAction: { findMany: actions } } as never, "u1", "p1");
    expect(ctx.priorUserInputs).toEqual(["B 관련 자료", "B 도 등록해"]);
  });

  it("truncates long assistant content to 1500 chars", async () => {
    const findMany = vi.fn(async () => [{ role: "assistant", content: "가".repeat(3000), toolSummary: null, createdAt: new Date() }]);
    const msgs = await loadConversation({ chatHistory: { findMany } } as never, "u1", "p1");
    expect(msgs[0].content.length).toBeLessThanOrEqual(1501);
  });
});

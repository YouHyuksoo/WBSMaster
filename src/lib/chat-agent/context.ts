/**
 * @file src/lib/chat-agent/context.ts
 * @description
 * AI 채팅의 최근 대화 맥락을 불러옵니다. "그중 긴급한 것만", "아까 그 이슈" 같은 이어지는 질문을 이해하게 합니다.
 *
 * 초보자 가이드:
 * - loadAgentContext(db, userId, projectId, turns=6): 같은 사용자·프로젝트의 최근 turns 턴(질문+답 = 2메시지)을 오래된 순으로
 *   history 에, 마지막 제안(확인 카드) 이후의 사용자 입력만 priorUserInputs 에 담는다. loadConversation 은 history 만.
 * - 이전 답에 도구 요약(toolSummary)이 있으면 "[이전 조회: 이슈 6건: ISS-008, ...]" 를 앞에 붙인다
 * - 확인 카드가 붙은 답은 "[이전 제안 · 등록 완료: ...]" 처럼 처리 상태를 붙인다.
 *   (2026-12-08 회귀: 상태가 없어 다음 요청 때 이미 등록한 WBS 를 새 요청과 함께 다시 제안해 두 번 등록됐다)
 * - 긴 답은 1,500자로 자른다 (토큰 절약)
 */

import type { prisma as PrismaInstance } from "@/lib/prisma";
import type { ChatMessage } from "@/lib/llm/tool-calling";

type Db = Pick<typeof PrismaInstance, "chatHistory" | "chatPendingAction">;
const MAX_CHARS = 1500;

/** 확인 카드 상태 → 다음 질문에 보일 말 */
const ACTION_STATE: Record<string, string> = {
  CONFIRMED: "등록 완료",
  CANCELLED: "취소됨",
  EXPIRED: "만료됨",
  FAILED: "실행 실패",
  PENDING: "아직 누르지 않음",
};

export interface AgentContext {
  history: ChatMessage[];
  /** 마지막 제안 뒤의 사용자 입력 (새 등록 초안의 근거). 이미 제안한 요청은 넣지 않는다 */
  priorUserInputs: string[];
}

export async function loadAgentContext(db: Db, userId: string, projectId: string | null, turns = 6): Promise<AgentContext> {
  const rows = (
    await db.chatHistory.findMany({
      where: { userId, projectId },
      orderBy: { createdAt: "desc" },
      take: turns * 2,
      select: { role: true, content: true, toolSummary: true, createdAt: true, pendingActionId: true, intakeDraftId: true },
    })
  ).reverse();

  const actionIds = rows.map((r) => r.pendingActionId).filter((id): id is string => !!id);
  const actions = actionIds.length
    ? await db.chatPendingAction.findMany({ where: { id: { in: actionIds }, userId }, select: { id: true, status: true, summary: true } })
    : [];
  const actionOf = new Map(actions.map((a) => [a.id, a]));

  const history = rows.map((r): ChatMessage => {
    if (r.role !== "assistant") return { role: "user", content: r.content };
    const action = r.pendingActionId ? actionOf.get(r.pendingActionId) : undefined;
    const summaries = Array.isArray(r.toolSummary)
      ? (r.toolSummary as { summary?: string }[]).map((s) => s.summary).filter((s): s is string => !!s && s !== action?.summary)
      : [];
    const body = r.content.length > MAX_CHARS ? `${r.content.slice(0, MAX_CHARS)}…` : r.content;
    const head = [
      summaries.length ? `[이전 조회: ${summaries.join(" / ")}]` : "",
      action ? `[이전 제안 · ${ACTION_STATE[action.status] ?? action.status}: ${action.summary}]` : "",
    ].filter(Boolean);
    return { role: "assistant", content: head.length ? `${head.join("\n")}\n${body}` : body };
  });

  const lastProposal = rows.findLastIndex((r) => r.role === "assistant" && (r.pendingActionId || r.intakeDraftId));
  const priorUserInputs = rows.slice(lastProposal + 1).filter((r) => r.role === "user").map((r) => r.content);
  return { history, priorUserInputs };
}

export async function loadConversation(db: Db, userId: string, projectId: string | null, turns = 6): Promise<ChatMessage[]> {
  return (await loadAgentContext(db, userId, projectId, turns)).history;
}

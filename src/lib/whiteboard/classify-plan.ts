/**
 * @file src/lib/whiteboard/classify-plan.ts
 * @description 분류 실행에 보낼 조각 고르기 · 대체(SUPERSEDED) 판단 · 후보 상태 표시입니다 (순수 함수).
 * 초보자 가이드:
 * - planRunInput: 글은 실행당 MAX_RUN_TEXT 자, 그림은 MAX_RUN_IMAGES 장까지. 넘친 것은 notes 에 이유를 남긴다.
 *   그림을 못 받는 AI 면 그림을 보내지 않고 unreadImageIds 에 넣는다 (그 그림이 근거인 후보는 "그림은 읽지 못함").
 * - supersededPieceIds: 이 실행보다 늦게 시작한 실행이 다시 고른 조각 → 이 실행에서 그 조각을 근거로 한 후보는 대체됨.
 * - markCandidates: 후보별 저장 상태(PENDING / DISCARDED+SUPERSEDED)와 imageUnread 를 정한다.
 */
import type { ParsedCandidate } from "./candidate-schema";

export const MAX_RUN_TEXT = 60_000;
export const MAX_RUN_IMAGES = 8;
export const MAX_RUN_PIECES = 20;

export interface PlanPiece { id: string; kind: string; text: string | null; fileName: string | null; storageKey: string | null }
export interface RunNote { pieceId: string; reason: string }

export function planRunInput(pieces: PlanPiece[], supportsImages: boolean) {
  const texts: { id: string; text: string }[] = [];
  const images: string[] = [];
  const unreadImageIds: string[] = [];
  const notes: RunNote[] = [];
  let left = MAX_RUN_TEXT;
  for (const p of pieces) {
    if (p.kind === "IMAGE") {
      if (supportsImages && images.length < MAX_RUN_IMAGES && p.storageKey) images.push(p.id);
      else {
        unreadImageIds.push(p.id);
        notes.push({ pieceId: p.id, reason: supportsImages ? `그림 ${MAX_RUN_IMAGES}장을 넘어 보내지 못함` : "AI 설정이 그림을 받지 않아 보내지 못함" });
      }
      continue;
    }
    const text = p.text ?? "";
    if (!text) continue;
    if (left <= 0) {
      notes.push({ pieceId: p.id, reason: `글 상한(${MAX_RUN_TEXT.toLocaleString()}자)을 넘어 보내지 못함` });
      continue;
    }
    if (text.length > left) notes.push({ pieceId: p.id, reason: "글이 길어 앞부분만 보냄" });
    texts.push({ id: p.id, text: text.slice(0, left) });
    left -= Math.min(text.length, left);
  }
  return { texts, images, unreadImageIds, notes };
}

export function supersededPieceIds(pieceIds: string[], laterRuns: { pieceIds: string[] }[]): string[] {
  const later = new Set(laterRuns.flatMap((r) => r.pieceIds));
  return pieceIds.filter((id) => later.has(id));
}

export function markCandidates(parsed: ParsedCandidate[], ctx: { superseded: string[]; unreadImageIds: string[] }) {
  const superseded = new Set(ctx.superseded);
  const unread = new Set(ctx.unreadImageIds);
  return parsed.map((c) => {
    const isSuperseded = c.sources.some((s) => superseded.has(s.pieceId));
    return {
      ...c,
      status: isSuperseded ? "DISCARDED" : "PENDING",
      discardReason: isSuperseded ? "SUPERSEDED" : null,
      imageUnread: c.sources.some((s) => unread.has(s.pieceId)),
    };
  });
}

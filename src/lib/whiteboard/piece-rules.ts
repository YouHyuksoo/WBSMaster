/**
 * @file src/lib/whiteboard/piece-rules.ts
 * @description 화이트보드 조각의 상한 · 권한 · 상태 규칙입니다 (DB 를 부르지 않는 순수 함수).
 * 초보자 가이드:
 * - piecePermissions: 보관은 프로젝트 멤버 누구나. 완전 삭제는 넣은 사람 · ADMIN 이고 어떤 후보의 근거로도 안 쓰인 조각만.
 *   고치기(제목 · 글)는 넣은 사람만, 등록된 후보의 근거가 되기 전까지만 (등록 항목의 근거가 나중에 바뀌지 않게).
 * - pieceStatus: 조각에 연결된 후보 상태로 보드에 보일 상태를 정한다. 처리 안 된 후보가 있으면 등록된 것이 있어도 CANDIDATE.
 */

/** 글 조각 하나의 최대 글자 수 */
export const MAX_PIECE_TEXT = 50_000;
/** 그림 조각으로 받는 형식 */
export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
/** 그림 파일 최대 크기 */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export type PieceKind = "TEXT" | "IMAGE" | "FILE";
export type PieceStatus = "NEW" | "CANDIDATE" | "REGISTERED" | "DONE";

export interface PiecePermissions {
  canArchive: true;
  canDelete: boolean;
  canEdit: boolean;
}

export function piecePermissions(
  piece: { createdById: string },
  user: { id: string; role: string },
  usage: { usedAsEvidence: boolean; usedByApproved: boolean }
): PiecePermissions {
  const isOwner = piece.createdById === user.id;
  return {
    canArchive: true,
    canDelete: (isOwner || user.role === "ADMIN") && !usage.usedAsEvidence,
    canEdit: isOwner && !usage.usedByApproved,
  };
}

export function pieceStatus(candidates: { status: string }[]): PieceStatus {
  if (!candidates.length) return "NEW";
  if (candidates.some((c) => c.status === "PENDING" || c.status === "APPROVING")) return "CANDIDATE";
  if (candidates.some((c) => c.status === "APPROVED")) return "REGISTERED";
  return "DONE";
}

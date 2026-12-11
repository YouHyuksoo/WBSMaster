/**
 * @file src/lib/whiteboard/pieces.ts
 * @description 화이트보드 조각 저장 · 목록 · 고치기 · 보관 · 삭제 · 원본 읽기입니다.
 * 초보자 가이드:
 * - 그림 · 문서 원본은 private/whiteboard/<id>.<확장자> 에 저장하고 공개 주소를 쓰지 않는다 (원본은 /api/whiteboard/pieces/[id]/file).
 * - 문서는 채팅 등록과 같은 extractDocument 로 글을 뽑아 text · segments 에 둔다.
 * - 권한(프로젝트 멤버 여부)은 라우트가 assertProjectAccess 로 먼저 검사한다. 여기서는 조각 단위 규칙(piece-rules)만 본다.
 */
import { readFile, unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { IMAGE_EXTENSIONS, resolveUploadPath, saveUpload, uploadsBlockedReason } from "@/lib/uploads";
import { DOCUMENT_EXTENSIONS, extractDocument } from "@/lib/chat-intake/extract";
import { WhiteboardError } from "./errors";
import { IMAGE_TYPES, MAX_IMAGE_BYTES, MAX_PIECE_TEXT, piecePermissions, pieceStatus, type PieceStatus } from "./piece-rules";

export interface Actor { id: string; name?: string | null; role: string }

const EVIDENCE_INCLUDE = {
  evidence: { select: { candidate: { select: { status: true, entityType: true, entityId: true, entityCode: true, title: true } } } },
} satisfies Prisma.WhiteboardPieceInclude;

type PieceRow = Prisma.WhiteboardPieceGetPayload<{ include: typeof EVIDENCE_INCLUDE }>;

/** 화면에 보낼 조각 (원본 경로 · 추출 위치는 빼고 상태 · 권한 · 등록 항목을 붙인다) */
export function viewPiece(p: PieceRow, user: Actor) {
  const cands = p.evidence.map((e) => e.candidate);
  const usage = { usedAsEvidence: cands.length > 0, usedByApproved: cands.some((c) => c.status === "APPROVED") };
  return {
    id: p.id, projectId: p.projectId, kind: p.kind, title: p.title, text: p.text,
    fileName: p.fileName, mimeType: p.mimeType, size: p.size, hasFile: !!p.storageKey,
    createdById: p.createdById, createdByName: p.createdByName, createdAt: p.createdAt, archivedAt: p.archivedAt,
    status: pieceStatus(cands) as PieceStatus,
    entities: cands.filter((c) => c.status === "APPROVED" && c.entityId)
      .map((c) => ({ type: c.entityType!, id: c.entityId!, code: c.entityCode, title: c.title })),
    permissions: piecePermissions(p, user, usage),
  };
}
export type PieceView = ReturnType<typeof viewPiece>;

function checkText(text: string) {
  if (text.length > MAX_PIECE_TEXT) throw new WhiteboardError(`글은 ${MAX_PIECE_TEXT.toLocaleString()}자까지 넣을 수 있습니다. 나눠서 넣어 주세요.`);
}

/** 요청 본문 값이 글(또는 비움)인지 확인한다 (숫자 · 객체가 오면 500 대신 400) */
function asText(v: unknown, name: string): string | null | undefined {
  if (v === undefined || v === null || typeof v === "string") return v as string | null | undefined;
  throw new WhiteboardError(`${name}은(는) 글이어야 합니다.`);
}

export async function createTextPiece(projectId: string, user: Actor, input: { title?: string | null; text: string }) {
  asText(input.title, "제목");
  const text = (asText(input.text, "내용") ?? "").trim();
  if (!text) throw new WhiteboardError("넣을 글이 비어 있습니다.");
  checkText(text);
  const row = await prisma.whiteboardPiece.create({
    data: { projectId, kind: "TEXT", title: input.title?.trim() || null, text, createdById: user.id, createdByName: user.name ?? null },
    include: EVIDENCE_INCLUDE,
  });
  return viewPiece(row, user);
}

export async function createFilePiece(projectId: string, user: Actor, file: File, title?: string | null) {
  const blocked = uploadsBlockedReason();
  if (blocked) throw new WhiteboardError(blocked);
  const id = randomUUID();
  const buffer = Buffer.from(await file.arrayBuffer());
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const isImage = IMAGE_TYPES.includes(file.type);
  let kind: "IMAGE" | "FILE";
  let text: string | null = null;
  let segments: unknown[] = [];
  let storageExt: string;
  if (isImage) {
    if (buffer.length > MAX_IMAGE_BYTES) throw new WhiteboardError("그림은 5MB 이하만 넣을 수 있습니다.");
    kind = "IMAGE";
    storageExt = IMAGE_EXTENSIONS[file.type];
  } else if (DOCUMENT_EXTENSIONS.includes(ext)) {
    kind = "FILE";
    const parts = await extractDocument(file.name, buffer, id);
    segments = parts;
    text = parts.map((s) => `[${s.location}]\n${s.text}`).join("\n\n");
    storageExt = ext;
  } else {
    throw new WhiteboardError("그림(png · jpg · webp · gif) 또는 문서(txt · md · docx · pdf · xlsx · xls · csv)만 넣을 수 있습니다.");
  }
  const storageKey = `private/whiteboard/${id}.${storageExt}`;
  await saveUpload(storageKey, buffer);
  try {
    const row = await prisma.whiteboardPiece.create({
      data: {
        id, projectId, kind, title: title?.trim() || null, text, storageKey, fileName: file.name.slice(0, 240),
        mimeType: file.type || "application/octet-stream", size: buffer.length, segments: segments as Prisma.InputJsonValue,
        createdById: user.id, createdByName: user.name ?? null,
      },
      include: EVIDENCE_INCLUDE,
    });
    return viewPiece(row, user);
  } catch (e) {
    const abs = resolveUploadPath(storageKey);
    if (abs) await unlink(abs).catch(() => undefined);
    throw e;
  }
}

export interface PieceFilter { status?: PieceStatus; mine?: boolean; q?: string; archived?: boolean }

export async function listPieces(projectId: string, filter: PieceFilter, user: Actor) {
  const q = filter.q?.trim();
  const rows = await prisma.whiteboardPiece.findMany({
    where: {
      projectId,
      archivedAt: filter.archived ? { not: null } : null,
      ...(filter.mine ? { createdById: user.id } : {}),
      ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { text: { contains: q, mode: "insensitive" } }, { fileName: { contains: q, mode: "insensitive" } }] } : {}),
    },
    include: EVIDENCE_INCLUDE,
    orderBy: { createdAt: "desc" },
    take: 500,
  });
  const views = rows.map((r) => viewPiece(r, user));
  return filter.status ? views.filter((v) => v.status === filter.status) : views;
}

/** 조각 한 개 (없으면 404). 라우트가 projectId 로 권한 검사를 한다 */
export async function getPieceRow(id: string) {
  const row = await prisma.whiteboardPiece.findUnique({ where: { id }, include: EVIDENCE_INCLUDE });
  if (!row) throw new WhiteboardError("조각을 찾을 수 없습니다.", 404);
  return row;
}

export async function updatePiece(id: string, user: Actor, patch: { title?: string | null; text?: string; archived?: boolean }) {
  asText(patch.title, "제목");
  asText(patch.text, "내용");
  const row = await getPieceRow(id);
  const view = viewPiece(row, user);
  const data: Prisma.WhiteboardPieceUpdateInput = {};
  if (patch.archived !== undefined) data.archivedAt = patch.archived ? new Date() : null;
  if (patch.title !== undefined || patch.text !== undefined) {
    if (!view.permissions.canEdit) throw new WhiteboardError("넣은 사람만, 등록된 항목의 근거가 되기 전까지만 고칠 수 있습니다.", 403);
    if (patch.title !== undefined) data.title = patch.title?.trim() || null;
    if (patch.text !== undefined) {
      if (row.kind !== "TEXT") throw new WhiteboardError("그림 · 문서 조각은 내용을 고칠 수 없습니다. 지우고 다시 넣어 주세요.");
      const text = patch.text.trim();
      if (!text) throw new WhiteboardError("글이 비어 있습니다.");
      checkText(text);
      data.text = text;
    }
  }
  const updated = await prisma.whiteboardPiece.update({ where: { id }, data, include: EVIDENCE_INCLUDE });
  return viewPiece(updated, user);
}

export async function deletePiece(id: string, user: Actor) {
  const row = await getPieceRow(id);
  if (!viewPiece(row, user).permissions.canDelete) {
    throw new WhiteboardError("넣은 사람이나 관리자만, 근거로 쓰이지 않은 조각만 지울 수 있습니다. 숨기려면 보관하세요.", 403);
  }
  try {
    await prisma.whiteboardPiece.delete({ where: { id } });
  } catch (e) {
    // 권한 확인 뒤 그사이 분류 근거가 된 경우 (근거 연결이 삭제를 막음)
    if ((e as { code?: string })?.code === "P2003") throw new WhiteboardError("그사이 분류 근거가 된 조각입니다. 숨기려면 보관하세요.", 409);
    throw e;
  }
  if (row.storageKey) {
    const abs = resolveUploadPath(row.storageKey);
    if (abs) await unlink(abs).catch(() => undefined);
  }
}

/** 원본 파일 (그림 · 문서) */
export async function pieceFile(row: { storageKey: string | null }) {
  if (!row.storageKey) throw new WhiteboardError("원본 파일이 없는 조각입니다.", 404);
  const abs = resolveUploadPath(row.storageKey);
  if (!abs) throw new WhiteboardError("원본 파일을 찾을 수 없습니다.", 404);
  try {
    return await readFile(abs);
  } catch {
    throw new WhiteboardError("원본 파일을 찾을 수 없습니다.", 404);
  }
}

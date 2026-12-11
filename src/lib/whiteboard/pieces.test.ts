/**
 * @file src/lib/whiteboard/pieces.test.ts
 * @description 조각 저장 상한 · 권한 거절 테스트입니다 (DB 는 목).
 * 초보자 가이드: 긴 붙여넣기는 저장 전에 400 으로 막고, 남의 조각 고치기 · 근거 조각 삭제는 403 이다.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ whiteboardPiece: { create: vi.fn(), findUnique: vi.fn(), update: vi.fn(), delete: vi.fn() } }));
vi.mock("@/lib/prisma", () => ({ prisma: db }));

import { createTextPiece, deletePiece, updatePiece } from "./pieces";
import { MAX_PIECE_TEXT } from "./piece-rules";

const me = { id: "u1", name: "나", role: "USER" };
const row = (over: Record<string, unknown> = {}) => ({
  id: "p1", projectId: "pj", kind: "TEXT", title: null, text: "글", storageKey: null, fileName: null, mimeType: null, size: null,
  createdById: "u1", createdByName: "나", createdAt: new Date(), archivedAt: null, evidence: [], ...over,
});

beforeEach(() => vi.clearAllMocks());

describe("pieces", () => {
  it("글이 상한을 넘으면 저장하지 않고 400", async () => {
    await expect(createTextPiece("pj", me, { text: "가".repeat(MAX_PIECE_TEXT + 1) })).rejects.toMatchObject({ status: 400 });
    expect(db.whiteboardPiece.create).not.toHaveBeenCalled();
  });

  it("남의 조각 글 고치기는 403", async () => {
    db.whiteboardPiece.findUnique.mockResolvedValue(row({ createdById: "u2" }));
    await expect(updatePiece("p1", me, { text: "새 글" })).rejects.toMatchObject({ status: 403 });
    expect(db.whiteboardPiece.update).not.toHaveBeenCalled();
  });

  it("남의 조각도 보관은 된다", async () => {
    db.whiteboardPiece.findUnique.mockResolvedValue(row({ createdById: "u2" }));
    db.whiteboardPiece.update.mockResolvedValue(row({ createdById: "u2", archivedAt: new Date() }));
    await expect(updatePiece("p1", me, { archived: true })).resolves.toMatchObject({ id: "p1" });
  });

  it("근거로 쓰인 조각은 넣은 사람도 지울 수 없다", async () => {
    db.whiteboardPiece.findUnique.mockResolvedValue(row({ evidence: [{ candidate: { status: "DISCARDED", entityType: null, entityId: null, entityCode: null, title: "x" } }] }));
    await expect(deletePiece("p1", me)).rejects.toMatchObject({ status: 403 });
    expect(db.whiteboardPiece.delete).not.toHaveBeenCalled();
  });

  it("제목 · 글이 글자가 아니면 500 이 아니라 400", async () => {
    await expect(createTextPiece("pj", me, { text: 123 as unknown as string })).rejects.toMatchObject({ status: 400 });
    db.whiteboardPiece.findUnique.mockResolvedValue(row());
    await expect(updatePiece("p1", me, { title: {} as unknown as string })).rejects.toMatchObject({ status: 400 });
    expect(db.whiteboardPiece.update).not.toHaveBeenCalled();
  });

  it("확인 뒤 그사이 근거가 생겨 DB 가 삭제를 막으면 409", async () => {
    db.whiteboardPiece.findUnique.mockResolvedValue(row());
    db.whiteboardPiece.delete.mockRejectedValueOnce(Object.assign(new Error("fk"), { code: "P2003" }));
    await expect(deletePiece("p1", me)).rejects.toMatchObject({ status: 409 });
  });
});

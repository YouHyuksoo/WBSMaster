/**
 * @file src/lib/whiteboard/classify.test.ts
 * @description 분류 실행 시작 · 저장 흐름 테스트입니다 (DB · AI 는 목).
 * 초보자 가이드: 다시 분류하면 옛 PENDING 후보를 대체로 버리고, 늦게 끝난 실행은 겹치는 근거 후보를 대체로 저장한다.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- 목 객체는 prisma 모양을 흉내만 낸다
  const d: Record<string, any> = {
    whiteboardPiece: { count: vi.fn(), findMany: vi.fn() },
    whiteboardCandidate: { updateMany: vi.fn(), create: vi.fn() },
    whiteboardRun: { create: vi.fn(), findUniqueOrThrow: vi.fn(), findUnique: vi.fn(), findMany: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    teamMember: { findMany: vi.fn(async () => [{ user: { name: "유혁수" } }]) },
  };
  d.$transaction = vi.fn(async (fn: (tx: unknown) => unknown) => fn(d));
  return d;
});
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/chat-intake/locks", () => ({ lockProjectWrites: vi.fn() }));
vi.mock("./similar", () => ({ findSimilar: vi.fn(async () => []) }));
vi.mock("@/lib/uploads", () => ({ resolveUploadPath: (k: string) => "/x/" + k }));
vi.mock("node:fs/promises", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs/promises")>();
  const readFile = vi.fn(async () => Buffer.from("PNG"));
  return { ...actual, readFile, default: { ...actual, readFile } };
});

import { executeRun, startRun } from "./classify";

const startedAt = new Date("2026-12-11T05:00:00Z");
const piece = (id: string, kind = "TEXT") => ({ id, projectId: "pj", kind, title: null, text: kind === "TEXT" ? "출하 라벨 LOT 안 찍힘" : null,
  fileName: kind === "IMAGE" ? "a.png" : null, storageKey: kind === "IMAGE" ? "private/whiteboard/none.png" : null, mimeType: kind === "IMAGE" ? "image/png" : null,
  createdByName: "나", createdAt: startedAt });
const answer = (cands: unknown[]) => JSON.stringify({ candidates: cands });
const llm = (raw: string, supportsImages = true) => ({ generate: vi.fn(async () => raw), generateWithImages: vi.fn(async () => raw), supportsImages, label: "테스트 AI" });

beforeEach(() => {
  vi.clearAllMocks();
  db.$transaction.mockImplementation(async (fn: (tx: unknown) => unknown) => fn(db));
  db.whiteboardRun.findUnique.mockResolvedValue({ status: "RUNNING" });
  db.whiteboardRun.findMany.mockResolvedValue([]);
});

describe("startRun", () => {
  it("고른 조각을 근거로 한 PENDING 후보를 대체로 버리고 실행을 만든다", async () => {
    db.whiteboardPiece.count.mockResolvedValue(2);
    db.whiteboardRun.create.mockResolvedValue({ id: "r1" });
    await expect(startRun("pj", ["p1", "p2", "p1"], { id: "u1", name: "나" })).resolves.toEqual({ runId: "r1" });
    expect(db.whiteboardCandidate.updateMany).toHaveBeenCalledWith({
      where: { projectId: "pj", status: "PENDING", evidence: { some: { pieceId: { in: ["p1", "p2"] } } } },
      data: expect.objectContaining({ status: "DISCARDED", discardReason: "SUPERSEDED" }),
    });
  });

  it("보관됐거나 다른 프로젝트 조각이 섞이면 409", async () => {
    db.whiteboardPiece.count.mockResolvedValue(1);
    await expect(startRun("pj", ["p1", "p2"], { id: "u1" })).rejects.toMatchObject({ status: 409 });
    expect(db.whiteboardRun.create).not.toHaveBeenCalled();
  });
});

describe("executeRun", () => {
  it("늦게 시작한 실행과 겹치는 근거 후보는 대체됨, 나머지는 PENDING", async () => {
    db.whiteboardRun.findUniqueOrThrow.mockResolvedValue({ id: "rA", projectId: "pj", pieceIds: ["p1", "p2"], startedAt });
    db.whiteboardPiece.findMany.mockResolvedValue([piece("p1"), piece("p2")]);
    db.whiteboardRun.findMany.mockResolvedValue([{ pieceIds: ["p2"] }]);
    await executeRun("rA", llm(answer([
      { type: "FIELD_ISSUE", title: "A", fields: { title: "A" }, sources: [{ pieceId: "p2" }] },
      { type: "TASK", title: "B", fields: { title: "B" }, sources: [{ pieceId: "p1" }] },
    ])));
    const saved = (db.whiteboardCandidate.create.mock.calls as { data: { title: string; status: string; discardReason: string | null } }[][]).map((c) => [c[0].data.title, c[0].data.status, c[0].data.discardReason]);
    expect(saved).toEqual([["A", "DISCARDED", "SUPERSEDED"], ["B", "PENDING", null]]);
    expect(db.whiteboardRun.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: "DONE" }) }));
  });

  it("그림을 못 받는 AI 면 그림 근거 후보에 imageUnread, 실행은 DONE", async () => {
    db.whiteboardRun.findUniqueOrThrow.mockResolvedValue({ id: "rB", projectId: "pj", pieceIds: ["i1", "p1"], startedAt });
    db.whiteboardPiece.findMany.mockResolvedValue([piece("i1", "IMAGE"), piece("p1")]);
    const ai = llm(answer([{ type: "FIELD_ISSUE", title: "캡처 오류", fields: { title: "캡처 오류" }, sources: [{ pieceId: "i1" }, { pieceId: "p1" }] }]), false);
    await executeRun("rB", ai);
    expect(ai.generateWithImages).not.toHaveBeenCalled();
    expect(db.whiteboardCandidate.create.mock.calls[0][0].data.imageUnread).toBe(true);
    expect(db.whiteboardRun.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: "DONE" }) }));
  });

  it("후보를 하나도 못 읽으면 실행은 ERROR 와 이유", async () => {
    db.whiteboardRun.findUniqueOrThrow.mockResolvedValue({ id: "rC", projectId: "pj", pieceIds: ["p1"], startedAt });
    db.whiteboardPiece.findMany.mockResolvedValue([piece("p1")]);
    await executeRun("rC", llm("모르겠습니다"));
    expect(db.whiteboardCandidate.create).not.toHaveBeenCalled();
    expect(db.whiteboardRun.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: "ERROR" }) }));
  });

  it("그림 보내기가 실패하면(글 전용 모델) 글만 다시 보내고 그림 근거 후보에 imageUnread, 실행은 DONE", async () => {
    db.whiteboardRun.findUniqueOrThrow.mockResolvedValue({ id: "rD", projectId: "pj", pieceIds: ["i1", "p1"], startedAt });
    db.whiteboardPiece.findMany.mockResolvedValue([piece("i1", "IMAGE"), piece("p1")]);
    const ai = llm(answer([{ type: "FIELD_ISSUE", title: "캡처 오류", fields: { title: "캡처 오류" }, sources: [{ pieceId: "i1" }] }]));
    ai.generateWithImages.mockRejectedValueOnce(new Error("this model does not support image input"));
    await executeRun("rD", ai);
    expect((ai.generateWithImages.mock.calls[0] as unknown[])[2]).toEqual([{ mimeType: "image/png", base64: Buffer.from("PNG").toString("base64"), label: "piece:i1" }]);
    expect(ai.generate).toHaveBeenCalledTimes(1);
    expect((ai.generate.mock.calls[0] as unknown[])[0]).toContain("그림을 보내지 못했다");
    expect(db.whiteboardCandidate.create.mock.calls[0][0].data.imageUnread).toBe(true);
    expect(db.whiteboardRun.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: "DONE" }) }));
  });

  it("분류 중 지워진 조각을 AI 가 근거로 대면 그 후보만 버리고 나머지는 저장", async () => {
    db.whiteboardRun.findUniqueOrThrow.mockResolvedValue({ id: "rE", projectId: "pj", pieceIds: ["p1", "gone"], startedAt });
    db.whiteboardPiece.findMany.mockResolvedValue([piece("p1")]);
    await executeRun("rE", llm(answer([
      { type: "TASK", title: "지운 조각", fields: { title: "x" }, sources: [{ pieceId: "gone" }] },
      { type: "TASK", title: "남은 조각", fields: { title: "y" }, sources: [{ pieceId: "p1" }] },
    ])));
    expect(db.whiteboardCandidate.create.mock.calls.map((c: { data: { title: string } }[]) => c[0].data.title)).toEqual(["남은 조각"]);
  });
});

/**
 * @file src/lib/whiteboard/classify.ts
 * @description 화이트보드 AI 분류 실행 시작 · 실행 · 실행 목록입니다.
 * 초보자 가이드:
 * - startRun: 같은 프로젝트의 보관 안 된 조각 1~20개만. 그 조각을 근거로 한 처리 안 된(PENDING) 후보는 "다시 분류로 대체됨"으로 버리고 실행(RUNNING)을 만든다.
 * - executeRun: 라우트가 after() 로 부른다. AI 응답을 검사해 후보 · 근거를 저장한다.
 *   저장할 때 이 실행보다 늦게 시작한 실행과 겹치는 근거의 후보는 대체됨으로 저장한다 (같은 일 중복 등록 방지).
 * - listRuns: 처리 안 된 후보가 있는 실행 + 최근 실행. 10분 넘게 RUNNING 이면 시간 초과(ERROR)로 보인다.
 */
import { readFile } from "node:fs/promises";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { resolveUploadPath } from "@/lib/uploads";
import { lockProjectWrites } from "@/lib/chat-intake/locks";
import type { LLMImage } from "@/lib/llm/client-base";
import { WhiteboardError } from "./errors";
import { parseCandidates, type CandidateType } from "./candidate-schema";
import { MAX_RUN_PIECES, markCandidates, planRunInput, supersededPieceIds, type RunNote } from "./classify-plan";
import { buildClassifyPrompt } from "./prompt";
import { isStalled } from "./approve";
import { findSimilar } from "./similar";

export interface RunLLM {
  generate: (prompt: string, systemPrompt: string) => Promise<string>;
  generateWithImages: (prompt: string, systemPrompt: string, images: LLMImage[]) => Promise<string>;
  supportsImages: boolean;
  label: string;
}

export const RUN_TIMEOUT_MS = 10 * 60 * 1000;

export async function startRun(projectId: string, pieceIds: string[], user: { id: string; name?: string | null }) {
  const ids = [...new Set(pieceIds)];
  if (!ids.length) throw new WhiteboardError("분류할 조각을 골라 주세요.");
  if (ids.length > MAX_RUN_PIECES) throw new WhiteboardError(`한 번에 ${MAX_RUN_PIECES}개까지 분류할 수 있습니다.`);
  return prisma.$transaction(async (tx) => {
    await lockProjectWrites(tx, projectId);
    const found = await tx.whiteboardPiece.count({ where: { id: { in: ids }, projectId, archivedAt: null } });
    if (found !== ids.length) throw new WhiteboardError("고른 조각 중 없거나 보관된 조각이 있습니다. 목록을 새로 고친 뒤 다시 골라 주세요.", 409);
    await tx.whiteboardCandidate.updateMany({
      where: { projectId, status: "PENDING", evidence: { some: { pieceId: { in: ids } } } },
      data: { status: "DISCARDED", discardReason: "SUPERSEDED", decidedAt: new Date() },
    });
    const run = await tx.whiteboardRun.create({
      data: { projectId, pieceIds: ids, requestedById: user.id, requestedByName: user.name ?? null },
    });
    return { runId: run.id };
  });
}

async function readImage(storageKey: string, mimeType: string | null, label: string): Promise<LLMImage | null> {
  const abs = resolveUploadPath(storageKey);
  if (!abs) return null;
  try {
    return { mimeType: mimeType || "image/png", base64: (await readFile(abs)).toString("base64"), label };
  } catch {
    return null;
  }
}

export async function executeRun(runId: string, llm: RunLLM): Promise<void> {
  try {
    const run = await prisma.whiteboardRun.findUniqueOrThrow({ where: { id: runId } });
    const rows = await prisma.whiteboardPiece.findMany({ where: { id: { in: run.pieceIds }, projectId: run.projectId } });
    const pieces = run.pieceIds.map((id) => rows.find((r) => r.id === id)).filter((r): r is NonNullable<typeof r> => !!r);
    const plan = planRunInput(pieces, llm.supportsImages);
    const images: LLMImage[] = [];
    const sentImages = new Set<string>();
    for (const id of plan.images) {
      const p = pieces.find((x) => x.id === id)!;
      // label 은 프롬프트의 "piece:<id>" 와 같은 이름표 (AI 가 어느 그림인지 가리킴)
      const img = await readImage(p.storageKey!, p.mimeType, `piece:${id}`);
      if (img) {
        images.push(img);
        sentImages.add(id);
      } else {
        plan.unreadImageIds.push(id);
        plan.notes.push({ pieceId: id, reason: "그림 파일을 읽지 못함" });
      }
    }
    const textOf = new Map(plan.texts.map((t) => [t.id, t.text]));
    const members = await prisma.teamMember.findMany({ where: { projectId: run.projectId }, select: { user: { select: { name: true } } } });
    const prompt = (withImages: Set<string>) => buildClassifyPrompt(
      pieces.map((p) => ({ ...p, text: p.kind === "IMAGE" ? null : textOf.get(p.id) ?? "", imageSent: withImages.has(p.id) })),
      { members: members.map((m) => m.user.name).filter((n): n is string => !!n), today: new Date().toISOString().slice(0, 10) }
    );
    let raw: string;
    if (images.length) {
      const first = prompt(sentImages);
      try {
        raw = await llm.generateWithImages(first.user, first.system, images);
      } catch (e) {
        // 모델이 그림을 받지 않는 설정(예: 글 전용 모델)이면 실행을 버리지 않고 글만 다시 보낸다
        for (const id of sentImages) {
          plan.unreadImageIds.push(id);
          plan.notes.push({ pieceId: id, reason: `AI 가 그림을 받지 않아 글만 보냄: ${e instanceof Error ? e.message.slice(0, 120) : String(e)}` });
        }
        const textOnly = prompt(new Set());
        raw = await llm.generate(textOnly.user, textOnly.system);
      }
    } else {
      const p = prompt(sentImages);
      raw = await llm.generate(p.user, p.system);
    }
    // 분류 중 지워진 조각은 근거로 받지 않는다 (근거 저장 실패로 실행 전체가 깨지지 않게)
    const parsed = parseCandidates(raw, pieces.map((p) => p.id));
    const notes: RunNote[] = [...plan.notes, ...parsed.dropped.map((d) => ({ pieceId: "", reason: `후보 ${d.index + 1} 버림: ${d.reason}` }))];
    if (!parsed.candidates.length && parsed.dropped.length) {
      await finishRun(runId, { status: "ERROR", error: "AI 응답에서 후보를 읽지 못했습니다. 다시 분류해 주세요.", model: llm.label, notes });
      return;
    }
    const similar = await Promise.all(parsed.candidates.map((c) => findSimilar(run.projectId, c.type, c.title)));
    await prisma.$transaction(async (tx) => {
      await lockProjectWrites(tx, run.projectId);
      const current = await tx.whiteboardRun.findUnique({ where: { id: runId }, select: { status: true } });
      if (current?.status !== "RUNNING") return;
      const later = await tx.whiteboardRun.findMany({
        where: { projectId: run.projectId, id: { not: runId }, startedAt: { gt: run.startedAt }, pieceIds: { hasSome: run.pieceIds } },
        select: { pieceIds: true },
      });
      const marked = markCandidates(parsed.candidates, { superseded: supersededPieceIds(run.pieceIds, later), unreadImageIds: plan.unreadImageIds });
      for (const [i, c] of marked.entries()) {
        await tx.whiteboardCandidate.create({
          data: {
            runId, projectId: run.projectId, type: c.type, title: c.title, fields: c.fields as Prisma.InputJsonValue, reason: c.reason ?? null,
            status: c.status, discardReason: c.discardReason, imageUnread: c.imageUnread,
            decidedAt: c.status === "DISCARDED" ? new Date() : null,
            similar: similar[i] as unknown as Prisma.InputJsonValue,
            evidence: { create: c.sources.map((s) => ({ pieceId: s.pieceId, quote: s.quote?.slice(0, 300) ?? null })) },
          },
        });
      }
      await tx.whiteboardRun.update({
        where: { id: runId },
        data: { status: "DONE", model: llm.label, notes: notes as unknown as Prisma.InputJsonValue, completedAt: new Date() },
      });
    }, { timeout: 20000 });
  } catch (e) {
    console.error("화이트보드 분류 실패:", e);
    await finishRun(runId, { status: "ERROR", error: e instanceof Error ? e.message.slice(0, 500) : String(e), model: llm.label, notes: [] })
      .catch((err) => console.error("화이트보드 분류 실패 기록 실패:", err));
  }
}

async function finishRun(runId: string, r: { status: string; error: string; model: string; notes: RunNote[] }) {
  await prisma.whiteboardRun.updateMany({
    where: { id: runId, status: "RUNNING" },
    data: { status: r.status, error: r.error, model: r.model, notes: r.notes as unknown as Prisma.InputJsonValue, completedAt: new Date() },
  });
}

const CANDIDATE_INCLUDE = {
  evidence: { select: { pieceId: true, quote: true, piece: { select: { kind: true, title: true, fileName: true, text: true } } } },
} satisfies Prisma.WhiteboardCandidateInclude;

export async function listRuns(projectId: string, opts: { mine?: boolean; userId: string }) {
  const where: Prisma.WhiteboardRunWhereInput = { projectId, ...(opts.mine ? { requestedById: opts.userId } : {}) };
  const [recent, withPending] = await Promise.all([
    prisma.whiteboardRun.findMany({ where, orderBy: { startedAt: "desc" }, take: 20, select: { id: true } }),
    prisma.whiteboardRun.findMany({ where: { ...where, candidates: { some: { status: { in: ["PENDING", "APPROVING"] } } } }, select: { id: true } }),
  ]);
  const ids = [...new Set([...withPending, ...recent].map((r) => r.id))];
  const runs = await prisma.whiteboardRun.findMany({
    where: { id: { in: ids } },
    orderBy: { startedAt: "desc" },
    include: { candidates: { orderBy: { createdAt: "asc" }, include: CANDIDATE_INCLUDE } },
  });
  const now = Date.now();
  return runs.map((r) => {
    const timedOut = r.status === "RUNNING" && now - r.startedAt.getTime() > RUN_TIMEOUT_MS;
    return {
      id: r.id, pieceIds: r.pieceIds, model: r.model, notes: r.notes, requestedById: r.requestedById, requestedByName: r.requestedByName,
      startedAt: r.startedAt, completedAt: r.completedAt,
      status: timedOut ? "ERROR" : r.status,
      error: timedOut ? "분류가 10분 넘게 끝나지 않았습니다. 다시 분류해 주세요." : r.error,
      candidates: r.candidates.map((c) => ({
        id: c.id, runId: c.runId, type: c.type as CandidateType, title: c.title, fields: c.fields as Record<string, unknown>, reason: c.reason,
        status: c.status, stalled: isStalled(c, now), discardReason: c.discardReason, imageUnread: c.imageUnread, similar: c.similar,
        entityType: c.entityType, entityId: c.entityId, entityCode: c.entityCode, decidedAt: c.decidedAt,
        evidence: c.evidence.map((e) => ({
          pieceId: e.pieceId, quote: e.quote, kind: e.piece.kind,
          label: e.piece.title || e.piece.fileName || (e.piece.text ?? "").slice(0, 30) || "(조각)",
        })),
      })),
    };
  });
}
export type RunView = Awaited<ReturnType<typeof listRuns>>[number];

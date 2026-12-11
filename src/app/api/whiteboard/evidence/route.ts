/**
 * @file src/app/api/whiteboard/evidence/route.ts
 * @description 등록된 항목(요구사항 · 이슈사항 · 협의요청 · TASK · 회의록)의 화이트보드 근거 조각 목록입니다.
 * 초보자 가이드:
 * - GET ?entityType=FIELD_ISSUE&entityId=... → [{ pieceId, kind, label, quote }]. 근거가 없으면 [].
 * - 근거를 만든 후보의 프로젝트로 assertProjectAccess 를 검사한다.
 */
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, assertProjectAccess } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const { user, error } = await requireAuth();
  if (error) return error;
  const entityType = request.nextUrl.searchParams.get("entityType");
  const entityId = request.nextUrl.searchParams.get("entityId");
  if (!entityType || !entityId) return NextResponse.json({ error: "entityType · entityId 가 필요합니다." }, { status: 400 });
  const cands = await prisma.whiteboardCandidate.findMany({
    where: { entityType, entityId, status: "APPROVED" },
    select: { projectId: true, evidence: { select: { pieceId: true, quote: true, piece: { select: { kind: true, title: true, fileName: true, text: true } } } } },
  });
  if (!cands.length) return NextResponse.json([]);
  const denied = await assertProjectAccess(cands[0].projectId, user!);
  if (denied) return denied;
  const seen = new Set<string>();
  const items = cands.flatMap((c) => c.evidence).filter((e) => !seen.has(e.pieceId) && seen.add(e.pieceId)).map((e) => ({
    pieceId: e.pieceId, kind: e.piece.kind, quote: e.quote,
    label: e.piece.title || e.piece.fileName || (e.piece.text ?? "").replace(/\s+/g, " ").slice(0, 30) || "(조각)",
  }));
  return NextResponse.json(items);
}

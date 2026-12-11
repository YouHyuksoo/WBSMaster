/**
 * @file src/app/api/whiteboard/candidates/[id]/route.ts
 * @description 화이트보드 분류 후보 고치기 · 버림 API 입니다.
 * 초보자 가이드:
 * - PATCH { type?, title?, fields? } → 고치기 (처리 안 된 후보만)
 * - PATCH { discard: true } → 버림, { confirmNone: true } → 기타 후보 확인(정리)
 * - 후보의 프로젝트로 assertProjectAccess 를 먼저 검사한다.
 */
import { NextRequest, NextResponse } from "next/server";
import { requireAuth, assertProjectAccess } from "@/lib/auth";
import { discardCandidate, editCandidate, getCandidateRow } from "@/lib/whiteboard/approve";
import { whiteboardErrorResponse } from "@/lib/whiteboard/errors";

type RouteParams = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  const { user, error } = await requireAuth();
  if (error) return error;
  const { id } = await params;
  try {
    const row = await getCandidateRow(id);
    const denied = await assertProjectAccess(row.projectId, user!);
    if (denied) return denied;
    const body = await request.json().catch(() => ({}));
    if (body.discard === true) await discardCandidate(id, user!, "USER");
    else if (body.confirmNone === true) await discardCandidate(id, user!, "NONE");
    else await editCandidate(id, { type: body.type, title: body.title, fields: body.fields && typeof body.fields === "object" ? body.fields : undefined });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return whiteboardErrorResponse(e);
  }
}

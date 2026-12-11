/**
 * @file src/app/api/whiteboard/pieces/[id]/route.ts
 * @description 화이트보드 조각 고치기 · 보관 · 되살리기 · 삭제 API 입니다.
 * 초보자 가이드:
 * - PATCH { title?, text?, archived? } : 보관(archived=true) · 되살리기(false)는 누구나, 제목 · 글 고치기는 넣은 사람만 (등록 근거가 되기 전까지)
 * - DELETE : 넣은 사람 · ADMIN 이고 근거로 안 쓰인 조각만
 * - 조각의 프로젝트로 assertProjectAccess 를 먼저 검사한다.
 */
import { NextRequest, NextResponse } from "next/server";
import { requireAuth, assertProjectAccess } from "@/lib/auth";
import { deletePiece, getPieceRow, updatePiece } from "@/lib/whiteboard/pieces";
import { whiteboardErrorResponse } from "@/lib/whiteboard/errors";

type RouteParams = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: RouteParams) {
  const { user, error } = await requireAuth();
  if (error) return error;
  const { id } = await params;
  try {
    const row = await getPieceRow(id);
    const denied = await assertProjectAccess(row.projectId, user!);
    if (denied) return denied;
    const body = await request.json().catch(() => ({}));
    return NextResponse.json(await updatePiece(id, user!, {
      title: body.title, text: body.text, archived: typeof body.archived === "boolean" ? body.archived : undefined,
    }));
  } catch (e) {
    return whiteboardErrorResponse(e);
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  const { user, error } = await requireAuth();
  if (error) return error;
  const { id } = await params;
  try {
    const row = await getPieceRow(id);
    const denied = await assertProjectAccess(row.projectId, user!);
    if (denied) return denied;
    await deletePiece(id, user!);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return whiteboardErrorResponse(e);
  }
}

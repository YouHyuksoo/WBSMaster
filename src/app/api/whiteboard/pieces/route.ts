/**
 * @file src/app/api/whiteboard/pieces/route.ts
 * @description 화이트보드 조각 목록 조회 · 새 조각 넣기 API 입니다.
 * 초보자 가이드:
 * - GET ?projectId=&status=&mine=1&q=&archived=1 → 조각 목록 (상태 · 권한 · 등록 항목 포함)
 * - POST JSON { projectId, title?, text } → 글 조각
 * - POST multipart/form-data (projectId, file, title?) → 그림 · 문서 조각
 */
import { NextRequest, NextResponse } from "next/server";
import { requireAuth, assertProjectAccess } from "@/lib/auth";
import { createFilePiece, createTextPiece, listPieces } from "@/lib/whiteboard/pieces";
import { whiteboardErrorResponse } from "@/lib/whiteboard/errors";
import type { PieceStatus } from "@/lib/whiteboard/piece-rules";

const STATUSES: PieceStatus[] = ["NEW", "CANDIDATE", "REGISTERED", "DONE"];

export async function GET(request: NextRequest) {
  const { user, error } = await requireAuth();
  if (error) return error;
  const sp = request.nextUrl.searchParams;
  const projectId = sp.get("projectId");
  if (!projectId) return NextResponse.json({ error: "프로젝트를 선택해 주세요." }, { status: 400 });
  const denied = await assertProjectAccess(projectId, user!);
  if (denied) return denied;
  const status = sp.get("status") as PieceStatus | null;
  const pieces = await listPieces(projectId, {
    status: status && STATUSES.includes(status) ? status : undefined,
    mine: sp.get("mine") === "1",
    q: sp.get("q") ?? undefined,
    archived: sp.get("archived") === "1",
  }, user!);
  return NextResponse.json(pieces);
}

export async function POST(request: NextRequest) {
  const { user, error } = await requireAuth();
  if (error) return error;
  try {
    if ((request.headers.get("content-type") ?? "").includes("multipart/form-data")) {
      const form = await request.formData();
      const projectId = String(form.get("projectId") ?? "");
      const file = form.get("file");
      if (!projectId) return NextResponse.json({ error: "프로젝트를 선택해 주세요." }, { status: 400 });
      const denied = await assertProjectAccess(projectId, user!);
      if (denied) return denied;
      if (!(file instanceof File)) return NextResponse.json({ error: "파일이 없습니다." }, { status: 400 });
      const title = form.get("title");
      return NextResponse.json(await createFilePiece(projectId, user!, file, typeof title === "string" ? title : null), { status: 201 });
    }
    const body = await request.json().catch(() => ({}));
    if (!body?.projectId) return NextResponse.json({ error: "프로젝트를 선택해 주세요." }, { status: 400 });
    const denied = await assertProjectAccess(body.projectId, user!);
    if (denied) return denied;
    return NextResponse.json(await createTextPiece(body.projectId, user!, { title: body.title, text: String(body.text ?? "") }), { status: 201 });
  } catch (e) {
    return whiteboardErrorResponse(e);
  }
}

/**
 * @file src/app/api/whiteboard/runs/route.ts
 * @description 화이트보드 AI 분류 실행 시작 · 실행(후보 포함) 목록 API 입니다.
 * 초보자 가이드:
 * - POST { projectId, pieceIds } → 202 { runId }. 분류는 응답 뒤(after)에 돌고 화면은 GET 으로 상태를 다시 읽는다.
 * - GET ?projectId=&mine=1 → 실행 묶음 목록 (처리 안 된 후보가 있는 실행 + 최근 20개)
 * - AI 설정은 요청한 사람의 설정(getUserLLM)을 쓴다. 설정이 없으면 400.
 */
import { NextRequest, NextResponse, after } from "next/server";
import { requireAuth, assertProjectAccess } from "@/lib/auth";
import { getUserLLM } from "@/lib/llm/user-llm";
import { executeRun, listRuns, startRun } from "@/lib/whiteboard/classify";
import { whiteboardErrorResponse } from "@/lib/whiteboard/errors";

export async function GET(request: NextRequest) {
  const { user, error } = await requireAuth();
  if (error) return error;
  const projectId = request.nextUrl.searchParams.get("projectId");
  if (!projectId) return NextResponse.json({ error: "프로젝트를 선택해 주세요." }, { status: 400 });
  const denied = await assertProjectAccess(projectId, user!);
  if (denied) return denied;
  return NextResponse.json(await listRuns(projectId, { mine: request.nextUrl.searchParams.get("mine") === "1", userId: user!.id }));
}

export async function POST(request: NextRequest) {
  const { user, error } = await requireAuth();
  if (error) return error;
  const body = await request.json().catch(() => null);
  if (!body?.projectId) return NextResponse.json({ error: "프로젝트를 선택해 주세요." }, { status: 400 });
  const denied = await assertProjectAccess(body.projectId, user!);
  if (denied) return denied;
  const llm = await getUserLLM(user!.id);
  if (llm.error !== undefined) return NextResponse.json({ error: llm.error }, { status: 400 });
  try {
    const pieceIds = Array.isArray(body.pieceIds) ? body.pieceIds.map(String) : [];
    const { runId } = await startRun(body.projectId, pieceIds, { id: user!.id, name: user!.name ?? user!.email });
    after(() => executeRun(runId, llm));
    return NextResponse.json({ runId }, { status: 202 });
  } catch (e) {
    return whiteboardErrorResponse(e);
  }
}

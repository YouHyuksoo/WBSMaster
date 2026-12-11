/**
 * @file src/app/api/whiteboard/candidates/[id]/approve/route.ts
 * @description 화이트보드 후보 하나를 승인해 요구사항 · 이슈사항 · 협의요청 · TASK 로 등록합니다.
 * 초보자 가이드: 두 번 눌러도 한 건만 등록된다 (선점). 필수 누락이면 400 과 누락 필드 이름.
 */
import { NextRequest, NextResponse } from "next/server";
import { requireAuth, assertProjectAccess } from "@/lib/auth";
import { approveCandidate, getCandidateRow } from "@/lib/whiteboard/approve";
import { whiteboardErrorResponse } from "@/lib/whiteboard/errors";

type RouteParams = { params: Promise<{ id: string }> };

export async function POST(_request: NextRequest, { params }: RouteParams) {
  const { user, error } = await requireAuth();
  if (error) return error;
  const { id } = await params;
  try {
    const row = await getCandidateRow(id);
    const denied = await assertProjectAccess(row.projectId, user!);
    if (denied) return denied;
    return NextResponse.json(await approveCandidate(id, { id: user!.id, name: user!.name ?? user!.email }));
  } catch (e) {
    return whiteboardErrorResponse(e);
  }
}

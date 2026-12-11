/**
 * @file src/app/api/whiteboard/runs/[id]/approve-all/route.ts
 * @description 분류 실행 묶음 하나의 처리 안 된 후보를 한꺼번에 승인합니다.
 * 초보자 가이드: 그 묶음 안에서만 동작한다 (남이 돌린 다른 묶음은 건드리지 않음). 필수 누락 후보는 건너뛰고 이유를 돌려준다.
 */
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, assertProjectAccess } from "@/lib/auth";
import { approveRun } from "@/lib/whiteboard/approve";
import { whiteboardErrorResponse } from "@/lib/whiteboard/errors";

type RouteParams = { params: Promise<{ id: string }> };

export async function POST(_request: NextRequest, { params }: RouteParams) {
  const { user, error } = await requireAuth();
  if (error) return error;
  const { id } = await params;
  const run = await prisma.whiteboardRun.findUnique({ where: { id }, select: { projectId: true } });
  if (!run) return NextResponse.json({ error: "분류 실행을 찾을 수 없습니다." }, { status: 404 });
  const denied = await assertProjectAccess(run.projectId, user!);
  if (denied) return denied;
  try {
    return NextResponse.json(await approveRun(id, { id: user!.id, name: user!.name ?? user!.email }));
  } catch (e) {
    return whiteboardErrorResponse(e);
  }
}

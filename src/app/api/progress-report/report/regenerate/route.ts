/**
 * @file src/app/api/progress-report/report/regenerate/route.ts
 * @description 프로젝트 관리자가 이번 주 · 지난주 확정본을 미리 보고 재생성한다.
 * 초보자 가이드:
 * 1. 주차와 확정 시각을 지정해 다른 확정본을 덮어쓰지 않게 한다.
 * 2. 저장하려면 미리보기에서 받은 revision을 보낸다.
 */
import { NextRequest, NextResponse } from "next/server";
import { assertProjectAccess, requireAuth } from "@/lib/auth";
import { assertPm } from "@/lib/progress-report/access";
import { bad, readProjectId } from "@/lib/progress-report/http";
import { RegenerationConflict } from "@/lib/progress-report/regenerate";
import { regenerateReport } from "@/lib/progress-report/regenerate-service";

export async function POST(request: NextRequest) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;
    const projectId = readProjectId(request.url);
    if (!projectId) return bad("프로젝트를 선택해 주세요.");
    const denied = await assertProjectAccess(projectId, user!);
    if (denied) return denied;
    const notPm = await assertPm(projectId, user!);
    if (notPm) return notPm;
    const body = await request.json().catch(() => null);
    if (!Number.isSafeInteger(body?.week) || body.week < 1 || typeof body.confirmedAt !== "string" ||
        !["schedule", "actuals"].includes(body.mode) ||
        (body.revision !== undefined && typeof body.revision !== "string") ||
        (body.reason !== undefined && (typeof body.reason !== "string" || body.reason.length > 500))) {
      return bad("주차, 확정 시각과 재생성 방식을 확인해 주세요.");
    }
    return NextResponse.json(await regenerateReport(projectId, user!.id, body));
  } catch (e) {
    if (e instanceof RegenerationConflict) return bad(e.message, 409);
    if (e instanceof Error && "code" in e && (e.code === "P2034" || e.code === "P2002")) {
      return bad("다른 변경이 먼저 저장됐습니다. 새로고침 후 다시 확인해 주세요.", 409);
    }
    return bad("재생성하지 못했습니다. 기존 확정본을 확인한 뒤 다시 시도해 주세요.", 500);
  }
}

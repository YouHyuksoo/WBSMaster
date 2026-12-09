/**
 * @file src/app/api/progress-report/role/route.ts
 * @description
 * 내 진행보고 역할 조회 API — 화면이 탭 · 버튼(설정 탭 · 확정)을 보일지 정할 때 쓴다.
 *
 * 초보자 가이드:
 * 1. GET ?projectId: 프로젝트 멤버 누구나 → { role: PM | MEMBER | CUSTOMER }
 * 2. 화면 표시용일 뿐, 실제 막기는 각 API 가 한다
 */

import { NextRequest, NextResponse } from "next/server";
import { requireAuth, assertProjectAccess } from "@/lib/auth";
import { getProgressRole } from "@/lib/progress-report/access";
import { bad, readProjectId } from "@/lib/progress-report/http";

export async function GET(request: NextRequest) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;
    const projectId = readProjectId(request.url);
    if (!projectId) return bad("projectId 가 필요합니다.");
    const denied = await assertProjectAccess(projectId, user!);
    if (denied) return denied;
    return NextResponse.json({ role: await getProgressRole(projectId, user!) });
  } catch (e) {
    console.error("진행보고 역할 조회 실패:", e);
    return bad("역할을 확인할 수 없습니다.", 500);
  }
}

/**
 * @file src/app/api/progress-report/input-status/route.ts
 * @description
 * 그 주차 주간보고 제출 현황 API (고객 진행보고 화면의 "입력 현황").
 *
 * 초보자 가이드:
 * 1. GET ?projectId&week: 우리 회사 멤버 (고객사 403)
 * 2. 고객사 소속 멤버는 제출 대상에서 뺀다
 * 3. 제출 = 그 프로젝트 주차 주간보고 상태가 SUBMITTED
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, assertProjectAccess } from "@/lib/auth";
import { assertNotCustomer, isCustomerAffiliation } from "@/lib/progress-report/access";
import { bad, readProjectId } from "@/lib/progress-report/http";
import { inBounds, parseWeek, weekBounds } from "@/lib/progress-report/report-week";

export async function GET(request: NextRequest) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;
    const projectId = readProjectId(request.url);
    if (!projectId) return bad("projectId 가 필요합니다.");
    const denied = await assertProjectAccess(projectId, user!);
    if (denied) return denied;
    const customer = await assertNotCustomer(projectId, user!);
    if (customer) return customer;

    const bounds = await weekBounds(projectId);
    const week = parseWeek(new URL(request.url).searchParams.get("week")) ?? (bounds.current === null ? null : Math.max(1, bounds.current));
    if (week === null) return bad("프로젝트 시작일이 없어 주차를 정할 수 없습니다.");
    if (!inBounds(week, bounds)) return bad(`1 ~ ${bounds.last}주차만 볼 수 있습니다.`);
    const [members, reports] = await Promise.all([
      prisma.teamMember.findMany({ where: { projectId }, include: { user: { select: { id: true, name: true, email: true, affiliation: true } } } }),
      prisma.weeklyReport.findMany({ where: { projectId, weekNumber: week, status: "SUBMITTED" }, select: { userId: true } }),
    ]);
    const done = new Set(reports.map((r) => r.userId));
    return NextResponse.json({
      week,
      members: members.filter((m) => !isCustomerAffiliation(m.user.affiliation)).map((m) => ({ userId: m.user.id, name: m.user.name || m.user.email, submitted: done.has(m.user.id) })),
    });
  } catch (e) {
    console.error("입력 현황 조회 실패:", e);
    return bad("입력 현황을 불러올 수 없습니다.", 500);
  }
}

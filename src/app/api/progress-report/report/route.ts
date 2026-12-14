/**
 * @file src/app/api/progress-report/report/route.ts
 * @description
 * 고객 진행보고 생성(미리보기) API. 주차를 고르면 출처 데이터를 모아 보고서 모델과 채울 것 목록을 돌려준다 (설계 4.5 · 4.6).
 *
 * 초보자 가이드:
 * 1. GET ?projectId&week — week 없으면 이번 주 월요일에 보고하는 주차 = 지난 주차 (1주차 중에는 1주차, 고객사는 가장 최근 확정 주차)
 * 2. 확정본이 있으면 확정본(저장된 숫자)을, 없으면 지금 데이터로 만든 초안 + 채울 것 목록
 * 3. 고객사 소속은 확정본만 (없으면 404 "아직 확정되지 않은 주차입니다.")
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, assertProjectAccess } from "@/lib/auth";
import { getProgressRole } from "@/lib/progress-report/access";
import { bad, readProjectId } from "@/lib/progress-report/http";
import { collectReportInput } from "@/lib/progress-report/collect";
import { buildReport } from "@/lib/progress-report/build";
import { runChecks } from "@/lib/progress-report/checks";
import { inBounds, parseWeek, weekBounds } from "@/lib/progress-report/report-week";

export async function GET(request: NextRequest) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;
    const projectId = readProjectId(request.url);
    if (!projectId) return bad("projectId 가 필요합니다.");
    const denied = await assertProjectAccess(projectId, user!);
    if (denied) return denied;
    const role = await getProgressRole(projectId, user!);
    const bounds = await weekBounds(projectId);
    const currentWeek = bounds.current === null ? null : Math.max(1, bounds.current);
    const confirmedWeeks = await prisma.progressReportSnapshot.findMany({ where: { projectId }, select: { weekNumber: true }, orderBy: { weekNumber: "asc" } });
    // 보고는 월요일에 하고 실적은 그 전 일요일까지다 → 주차를 안 주면 실적이 다 쌓인 지난 주차를 보여 준다
    const reportWeek = currentWeek === null ? null : Math.max(1, currentWeek - 1);
    // 고객사는 주차를 안 주면 가장 최근 확정본을 본다
    const fallback = role === "CUSTOMER" ? confirmedWeeks.at(-1)?.weekNumber ?? reportWeek : reportWeek;
    const week = parseWeek(new URL(request.url).searchParams.get("week")) ?? fallback;
    if (week === null) return bad("프로젝트 시작일이 없어 주차를 정할 수 없습니다. 프로젝트 관리에서 시작일을 넣어 주세요.");
    if (!inBounds(week, bounds)) return bad(`1 ~ ${bounds.last}주차만 볼 수 있습니다.`);
    const snap = await prisma.progressReportSnapshot.findUnique({ where: { projectId_weekNumber: { projectId, weekNumber: week } } });
    const base = { role, week, currentWeek, confirmedWeeks: confirmedWeeks.map((c) => c.weekNumber) };
    if (snap) {
      const by = await prisma.user.findUnique({ where: { id: snap.confirmedById }, select: { name: true } });
      return NextResponse.json({ ...base, model: snap.model, checks: [], confirmed: { at: snap.confirmedAt, by: by?.name ?? null } });
    }
    if (role === "CUSTOMER") return NextResponse.json({ ...base, error: "아직 확정되지 않은 주차입니다." }, { status: 404 });
    const input = await collectReportInput(projectId, week);
    return NextResponse.json({ ...base, model: buildReport(input), checks: runChecks(input), confirmed: null });
  } catch (e) {
    console.error("고객 진행보고 생성 실패:", e);
    return bad("고객 진행보고를 만들 수 없습니다.", 500);
  }
}

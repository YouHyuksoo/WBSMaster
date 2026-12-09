/**
 * @file src/app/api/progress-report/manual-actuals/route.ts
 * @description
 * 확정본이 없는 지난 주차의 누계 실적 % 수기 입력 API (설계 4.5, 처음 1~6주차용).
 *
 * 초보자 가이드:
 * 1. GET: 우리 회사 멤버, PUT: PM
 * 2. PUT { items: [{ weekNumber, cumulativeActual | null }] } — null 이면 지움
 * 3. 확정본이 있는 주차는 받지 않는다 (확정본이 근거)
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, assertProjectAccess } from "@/lib/auth";
import { assertNotCustomer, assertPm } from "@/lib/progress-report/access";
import { bad, readProjectId } from "@/lib/progress-report/http";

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

    const [manual, snaps] = await Promise.all([
      prisma.progressManualActual.findMany({ where: { projectId }, orderBy: { weekNumber: "asc" } }),
      prisma.progressReportSnapshot.findMany({ where: { projectId }, select: { weekNumber: true } }),
    ]);
    return NextResponse.json({ items: manual.map((m) => ({ weekNumber: m.weekNumber, cumulativeActual: m.cumulativeActual })), confirmedWeeks: snaps.map((s) => s.weekNumber) });
  } catch (e) {
    console.error("수기 실적 조회 실패:", e);
    return bad("수기 실적을 불러올 수 없습니다.", 500);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;
    const projectId = readProjectId(request.url);
    if (!projectId) return bad("projectId 가 필요합니다.");
    const denied = await assertProjectAccess(projectId, user!);
    if (denied) return denied;
    const notPm = await assertPm(projectId, user!);
    if (notPm) return notPm;

    const { items } = (await request.json()) as { items?: { weekNumber: number; cumulativeActual: number | null }[] };
    if (!Array.isArray(items)) return bad("items 가 필요합니다.");
    for (const it of items) {
      if (!Number.isInteger(it.weekNumber) || it.weekNumber < 1) return bad("주차가 올바르지 않습니다.");
      if (it.cumulativeActual !== null && !(typeof it.cumulativeActual === "number" && it.cumulativeActual >= 0 && it.cumulativeActual <= 100)) return bad("누계 실적은 0~100 사이여야 합니다.");
    }
    const confirmed = await prisma.progressReportSnapshot.findMany({ where: { projectId, weekNumber: { in: items.map((i) => i.weekNumber) } }, select: { weekNumber: true } });
    if (confirmed.length) return bad(`확정된 주차(${confirmed.map((c) => c.weekNumber).join(", ")})는 수기로 넣을 수 없습니다.`);
    await prisma.$transaction(items.map((it) => it.cumulativeActual === null
      ? prisma.progressManualActual.deleteMany({ where: { projectId, weekNumber: it.weekNumber } })
      : prisma.progressManualActual.upsert({
          where: { projectId_weekNumber: { projectId, weekNumber: it.weekNumber } },
          create: { projectId, weekNumber: it.weekNumber, cumulativeActual: it.cumulativeActual, enteredById: user!.id },
          update: { cumulativeActual: it.cumulativeActual, enteredById: user!.id },
        })));
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("수기 실적 저장 실패:", e);
    return bad("수기 실적을 저장할 수 없습니다.", 500);
  }
}

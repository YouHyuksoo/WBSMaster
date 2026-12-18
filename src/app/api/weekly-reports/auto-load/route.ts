/**
 * @file src/app/api/weekly-reports/auto-load/route.ts
 * @description
 * 주간보고 자동 데이터 로드 API 라우트입니다.
 * 전주의 차주계획 항목과 해당 주에 완료된 Task를 조회합니다.
 *
 * 초보자 가이드:
 * 1. **GET /api/weekly-reports/auto-load**: 자동 로드 데이터 조회
 *    - ?projectId=xxx: 프로젝트 ID (필수)
 *    - ?year=2026: 현재 연도 (필수)
 *    - ?weekNumber=2: 현재 주차 (필수)
 *
 * 반환 데이터:
 * - previousPlanItems: 전주 차주계획 항목들 (NEXT_PLAN → PREVIOUS_RESULT로 변환 가능)
 * - completedTasks: 해당 주에 완료된 Task 목록
 *
 * 인증: requireAuth + assertProjectAccess (프로젝트 멤버 · ADMIN 만)
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, assertProjectAccess } from "@/lib/auth";
import { isoWeek } from "@/lib/progress-report/util";
import { reportPeriod } from "@/lib/report-calendar";
import { addDays, toDay } from "@/lib/progress-report/dates";

function previousCalendarWeek(start: Date) {
  const { year, week } = isoWeek(addDays(toDay(start), -7));
  return { year, weekNumber: week };
}

/**
 * 자동 로드 데이터 조회
 * GET /api/weekly-reports/auto-load
 */
export async function GET(request: NextRequest) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get("projectId");
    const yearStr = searchParams.get("year");
    const weekNumberStr = searchParams.get("weekNumber");

    // 필수 파라미터 검증
    if (!projectId || !yearStr || !weekNumberStr) {
      return NextResponse.json(
        { error: "projectId, year, weekNumber는 필수입니다." },
        { status: 400 }
      );
    }

    const denied = await assertProjectAccess(projectId, user!);
    if (denied) return denied;

    const year = parseInt(yearStr, 10);
    const weekNumber = parseInt(weekNumberStr, 10);

    const currentUserId = user!.id;

    const project = await prisma.project.findUnique({ where: { id: projectId }, select: { startDate: true } });
    if (!project) return NextResponse.json({ error: "프로젝트를 찾을 수 없습니다." }, { status: 404 });
    const { weekStart, weekEnd } = reportPeriod(project.startDate, year, weekNumber);
    const previous = project.startDate
      ? { weekNumber: weekNumber - 1 }
      : previousCalendarWeek(weekStart);

    // 프로젝트 주차는 연도가 바뀌어도 이어진다. 프로젝트 1주차에는 이전 보고서가 없다.
    const previousReport = project.startDate && weekNumber === 1 ? null : await prisma.weeklyReport.findFirst({
      where: {
        projectId,
        userId: currentUserId,
        ...previous,
      },
      orderBy: { createdAt: "desc" },
      include: {
        items: {
          where: {
            type: "NEXT_PLAN",
          },
          orderBy: { order: "asc" },
          include: {
            linkedTask: {
              select: {
                id: true,
                title: true,
                status: true,
                priority: true,
              },
            },
            linkedWbs: {
              select: {
                id: true,
                code: true,
                name: true,
                level: true,
              },
            },
          },
        },
      },
    });

    // 2. 해당 주에 완료된 Task 조회
    const completedTasks = await prisma.task.findMany({
      where: {
        projectId,
        assigneeId: currentUserId,
        status: "COMPLETED",
        completedAt: {
          gte: weekStart,
          lte: weekEnd,
        },
      },
      select: {
        id: true,
        title: true,
        status: true,
        completedAt: true,
        assigneeId: true,
      },
      orderBy: { completedAt: "asc" },
    });

    return NextResponse.json({
      previousPlanItems: previousReport?.items || [],
      completedTasks: completedTasks.map((task) => ({
        ...task,
        completedAt: task.completedAt?.toISOString() || null,
      })),
    });
  } catch (error) {
    console.error("자동 로드 데이터 조회 실패:", error);
    return NextResponse.json(
      { error: "자동 로드 데이터를 조회할 수 없습니다." },
      { status: 500 }
    );
  }
}

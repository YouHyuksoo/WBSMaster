/**
 * @file src/app/api/weekly-reports/[id]/items/route.ts
 * @description
 * 주간보고 항목 관리 API 라우트입니다.
 * 항목 목록 조회(GET), 항목 추가(POST)를 처리합니다.
 *
 * 초보자 가이드:
 * 1. **GET /api/weekly-reports/:id/items**: 항목 목록 조회
 * 2. **POST /api/weekly-reports/:id/items**: 새 항목 추가
 * 3. 인증: requireAuth. GET 은 assertProjectAccess (보고서의 projectId 기준), POST 는 작성자 본인만
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { WorkCategory, ReportItemType } from "@prisma/client";
import { requireAuth, assertProjectAccess } from "@/lib/auth";
import { resultUpdate } from "@/lib/weekly-result";
import { previousReportWeek } from "@/lib/report-calendar";
import { parseEffortDays } from "@/lib/progress-report/effort";
import { allWbsInProject } from "@/lib/progress-report/http";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * 주간보고 항목 목록 조회
 * GET /api/weekly-reports/:id/items
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;

    const { id: reportId } = await params;

    // 보고서 존재 확인
    const report = await prisma.weeklyReport.findUnique({
      where: { id: reportId },
    });

    if (!report) {
      return NextResponse.json(
        { error: "주간보고를 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    const denied = await assertProjectAccess(report.projectId, user!);
    if (denied) return denied;

    const items = await prisma.weeklyReportItem.findMany({
      where: { reportId },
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
      orderBy: [
        { type: "asc" },
        { order: "asc" },
      ],
    });

    return NextResponse.json(items);
  } catch (error) {
    console.error("주간보고 항목 목록 조회 실패:", error);
    return NextResponse.json(
      { error: "항목 목록을 조회할 수 없습니다." },
      { status: 500 }
    );
  }
}

/**
 * 주간보고 항목 추가
 * POST /api/weekly-reports/:id/items
 */
export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    // 로그인 확인 (입력 검사보다 먼저)
    const { user, error } = await requireAuth();
    if (error) return error;

    const { id: reportId } = await params;
    const body = await request.json();
    const {
      type,
      category,
      title,
      description,
      targetDate,
      remarks,
      isAdditional,
      isCompleted,
      progress,
      linkedTaskId,
      linkedWbsId,
      order,
      effortDays,
    } = body;

    // 필수 필드 검증
    if (!type || !category || !title) {
      return NextResponse.json(
        { error: "type, category, title은 필수입니다." },
        { status: 400 }
      );
    }

    // 보고서 존재 확인
    const report = await prisma.weeklyReport.findUnique({
      where: { id: reportId },
    });

    if (!report) {
      return NextResponse.json(
        { error: "주간보고를 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    // 소유권 확인: 본인의 보고서에만 항목 추가 가능
    if (report.userId !== user!.id) {
      return NextResponse.json(
        { error: "본인의 주간보고에만 항목을 추가할 수 있습니다." },
        { status: 403 }
      );
    }

    // WBS 연결은 이 보고서 프로젝트의 WBS 만 (제출하면 그 WBS 진척이 바뀐다)
    const denied = await assertProjectAccess(report.projectId, user!);
    if (denied) return denied;
    if (linkedWbsId && !(await allWbsInProject(report.projectId, [linkedWbsId]))) {
      return NextResponse.json({ error: "이 프로젝트의 WBS 작업이 아닙니다." }, { status: 400 });
    }

    const result = type === "PREVIOUS_RESULT" ? resultUpdate(body) : { isCompleted: isCompleted ?? false, progress: progress ?? 0 };
    if (!result) return NextResponse.json({ error: "실적 상태와 진행률을 확인하세요." }, { status: 400 });
    const sourcePlanId = body.sourcePlanId;
    if (sourcePlanId != null) {
      const project = await prisma.project.findUnique({ where: { id: report.projectId }, select: { startDate: true } });
      const previous = project && previousReportWeek(project.startDate, report.year, report.weekNumber);
      const source = previous && typeof sourcePlanId === "string" && type === "PREVIOUS_RESULT" && !isAdditional
        ? await prisma.weeklyReportItem.findFirst({
          where: { id: sourcePlanId, type: "NEXT_PLAN", report: { projectId: report.projectId, userId: report.userId, ...previous } },
          select: { id: true },
        }) : null;
      if (!source)
        return NextResponse.json({ error: "본인의 직전 주 계획만 이월할 수 있습니다." }, { status: 400 });
      const existing = await prisma.weeklyReportItem.findUnique({ where: { reportId_sourcePlanId: { reportId, sourcePlanId } } });
      if (existing) return NextResponse.json(existing);
    }

    // 현재 최대 order 값 조회
    const maxOrderItem = await prisma.weeklyReportItem.findFirst({
      where: { reportId, type: type as ReportItemType },
      orderBy: { order: "desc" },
    });
    const nextOrder = order !== undefined ? order : (maxOrderItem?.order ?? -1) + 1;

    // 항목 생성
    const item = await prisma.weeklyReportItem.create({
      data: {
        type: type as ReportItemType,
        category: category as WorkCategory,
        title,
        description: description || null,
        targetDate: targetDate ? new Date(targetDate) : null,
        remarks: remarks || null,
        isAdditional: isAdditional ?? false,
        ...result,
        sourcePlanId,
        linkedTaskId: linkedTaskId || null,
        linkedWbsId: linkedWbsId || null,
        effortDays: parseEffortDays(effortDays) ?? null,
        order: nextOrder,
        reportId,
      },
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
    });

    return NextResponse.json(item, { status: 201 });
  } catch (error) {
    console.error("주간보고 항목 추가 실패:", error);
    return NextResponse.json(
      { error: "항목을 추가할 수 없습니다." },
      { status: 500 }
    );
  }
}

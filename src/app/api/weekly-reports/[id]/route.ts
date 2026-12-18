/**
 * @file src/app/api/weekly-reports/[id]/route.ts
 * @description
 * 주간보고 개별 관리 API 라우트입니다.
 * 주간보고 상세 조회(GET), 수정(PATCH), 삭제(DELETE)를 처리합니다.
 *
 * 초보자 가이드:
 * 1. **GET /api/weekly-reports/:id**: 주간보고 상세 조회
 * 2. **PATCH /api/weekly-reports/:id**: 주간보고 수정
 * 3. **DELETE /api/weekly-reports/:id**: 주간보고 삭제
 * 4. 인증: requireAuth. GET 은 assertProjectAccess (보고서의 projectId 기준), PATCH · DELETE 는 작성자 본인만
 */

import { NextRequest, NextResponse } from "next/server";
import { pairPlans } from "@/lib/weekly-carry";
import { previousReportWeek, withReportDates } from "@/lib/report-calendar";
import { prisma } from "@/lib/prisma";
import { ReportStatus } from "@prisma/client";
import { requireAuth, assertProjectAccess } from "@/lib/auth";
import { applyWeeklyReportToWbs } from "@/lib/progress-report/apply-weekly";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * 주간보고 상세 조회
 * GET /api/weekly-reports/:id
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;

    const { id } = await params;

    const report = await prisma.weeklyReport.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
          },
        },
        project: {
          select: {
            startDate: true,
            id: true,
            name: true,
          },
        },
        items: {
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

    if (!report) {
      return NextResponse.json(
        { error: "주간보고를 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    const denied = await assertProjectAccess(report.projectId, user!);
    if (denied) return denied;

    // 이미 제출한 문서는 수정하지 않고 빠진 계획을 읽기 전용으로 표시한다.
    const previous = previousReportWeek(report.project.startDate, report.year, report.weekNumber);
    if (report.status === "SUBMITTED" && previous) {
      const plans = await prisma.weeklyReportItem.findMany({
        where: { type: "NEXT_PLAN", report: { ...previous, projectId: report.projectId, userId: report.userId, status: "SUBMITTED" } },
        orderBy: { order: "asc" },
      });
      const { pairs } = pairPlans(plans, report.items.filter(i => i.type === "PREVIOUS_RESULT" && !i.isAdditional));
      const unreportedPlans = pairs.filter(p => !p.result).map(p => p.plan);
      return NextResponse.json({ ...withReportDates(report), unreportedPlans });
    }
    return NextResponse.json(withReportDates(report));
  } catch (error) {
    console.error("주간보고 상세 조회 실패:", error);
    return NextResponse.json(
      { error: "주간보고를 조회할 수 없습니다." },
      { status: 500 }
    );
  }
}

/**
 * 주간보고 수정
 * PATCH /api/weekly-reports/:id
 */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;

    const { id } = await params;
    const body = await request.json();
    const { issueContent, status } = body;

    // 기존 보고서 확인
    const existingReport = await prisma.weeklyReport.findUnique({
      where: { id },
    });

    if (!existingReport) {
      return NextResponse.json(
        { error: "주간보고를 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    // 소유권 확인: 본인의 보고서만 수정 가능
    if (existingReport.userId !== user!.id) {
      return NextResponse.json(
        { error: "본인의 주간보고만 수정할 수 있습니다." },
        { status: 403 }
      );
    }

    // 업데이트 데이터 구성
    const updateData: {
      issueContent?: string | null;
      status?: ReportStatus;
      submittedAt?: Date | null;
    } = {};

    if (issueContent !== undefined) {
      updateData.issueContent = issueContent;
    }

    if (status !== undefined) {
      updateData.status = status as ReportStatus;
      // 제출 완료 상태로 변경 시 submittedAt 설정
      if (status === "SUBMITTED") {
        updateData.submittedAt = new Date();
      }
    }

    // 제출하면 WBS 에 연결된 전주 실적 진행률을 WBS 진척에 반영한다 (고객 진행보고 근거).
    // 상태 변경과 반영을 한 트랜잭션으로 묶는다 — 반영이 실패하면 제출도 되돌려 다시 제출할 때 재시도된다
    const submitting = status === "SUBMITTED" && existingReport.status !== "SUBMITTED";
    const report = await prisma.$transaction(async (tx) => {
      const updated = await tx.weeklyReport.update({
        where: { id },
        data: updateData,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              avatar: true,
            },
          },
          project: {
            select: {
              id: true,
              name: true,
            },
          },
          items: {
            orderBy: { order: "asc" },
          },
        },
      });
      if (submitting) await applyWeeklyReportToWbs(id, user!.id, new Date(), tx);
      return updated;
    }, { timeout: 20000 });

    return NextResponse.json(withReportDates(report));
  } catch (error) {
    console.error("주간보고 수정 실패:", error);
    return NextResponse.json(
      { error: "주간보고를 수정할 수 없습니다." },
      { status: 500 }
    );
  }
}

/**
 * 주간보고 삭제
 * DELETE /api/weekly-reports/:id
 */
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;

    const { id } = await params;

    // 기존 보고서 확인
    const existingReport = await prisma.weeklyReport.findUnique({
      where: { id },
    });

    if (!existingReport) {
      return NextResponse.json(
        { error: "주간보고를 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    // 소유권 확인: 본인의 보고서만 삭제 가능
    if (existingReport.userId !== user!.id) {
      return NextResponse.json(
        { error: "본인의 주간보고만 삭제할 수 있습니다." },
        { status: 403 }
      );
    }

    // 삭제 (연관된 items도 cascade 삭제됨)
    await prisma.weeklyReport.delete({
      where: { id },
    });

    return NextResponse.json({ message: "주간보고가 삭제되었습니다." });
  } catch (error) {
    console.error("주간보고 삭제 실패:", error);
    return NextResponse.json(
      { error: "주간보고를 삭제할 수 없습니다." },
      { status: 500 }
    );
  }
}

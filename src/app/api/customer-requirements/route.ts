/**
 * @file src/app/api/customer-requirements/route.ts
 * @description
 * 고객요구사항 목록 조회 및 생성 API입니다.
 *
 * 초보자 가이드:
 * - GET /api/customer-requirements: 목록 조회 (필터링 지원)
 * - POST /api/customer-requirements: 새 고객요구사항 생성
 *   (사업부는 받지 않는다. DB 기본값 POLE 으로 저장)
 * - 인증: requireAuth + assertProjectAccess (프로젝트 멤버 · ADMIN 만). 목록은 ADMIN 이 아니면 projectId 필수
 */

import { NextRequest, NextResponse } from "next/server";
import { changeTypeIndex, changeTypesOf } from "@/lib/to-be/change-types-by-sfr";
import { prisma } from "@/lib/prisma";
import { requireAuth, assertProjectAccess } from "@/lib/auth";
import { createCustomerRequirement } from "@/lib/services/customerRequirementService";

/**
 * 고객요구사항 목록 조회
 * GET /api/customer-requirements
 */
export async function GET(request: NextRequest) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;

    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get("projectId");
    const applyStatus = searchParams.get("applyStatus");
    const search = searchParams.get("search");

    // 필터 조건 구성
    const where: Record<string, unknown> = {};

    if (projectId) {
      const denied = await assertProjectAccess(projectId, user!);
      if (denied) return denied;
      where.projectId = projectId;
    } else if (user!.role !== "ADMIN") {
      return NextResponse.json({ error: "projectId 가 필요합니다." }, { status: 400 });
    }


    if (applyStatus) {
      where.applyStatus = applyStatus;
    }

    if (search) {
      where.OR = [
        { code: { contains: search, mode: "insensitive" } },
        { functionName: { contains: search, mode: "insensitive" } },
        { content: { contains: search, mode: "insensitive" } },
        { requester: { contains: search, mode: "insensitive" } },
      ];
    }

    const requirements = await prisma.customerRequirement.findMany({
      where,
      include: {
        project: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: [
        { sequence: "asc" },
        { createdAt: "desc" },
      ],
    });

    // 변화유형: To-Be 관리번호(요구 번호 · TO-BE 번호)로 TO-BE 업무를 찾아 붙인다 (저장하지 않음)
    const projectIds = [...new Set(requirements.map((r) => r.projectId))];
    const toBe = await prisma.toBeItem.findMany({
      where: { overview: { projectId: { in: projectIds } } },
      select: { sfrCodes: true, changeType: true, toBeManagementNo: true, overview: { select: { projectId: true } } },
    });
    const indexes = new Map(projectIds.map((pid) => [pid, changeTypeIndex(toBe.filter((t) => t.overview.projectId === pid))]));
    return NextResponse.json(requirements.map((r) => ({ ...r, changeTypes: changeTypesOf(r.toBeCode, indexes.get(r.projectId)!) })));
  } catch (error) {
    console.error("고객요구사항 목록 조회 실패:", error);
    return NextResponse.json(
      { error: "고객요구사항 목록을 불러올 수 없습니다." },
      { status: 500 }
    );
  }
}

/**
 * 고객요구사항 생성
 * POST /api/customer-requirements
 */
export async function POST(request: NextRequest) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;

    const body = await request.json();
    const { projectId, category, functionName, content, requestDate, requester, solution, applyStatus, remarks, toBeCode } = body;

    // 필수 값 검증
    if (!projectId) {
      return NextResponse.json({ error: "프로젝트 ID는 필수입니다." }, { status: 400 });
    }

    const denied = await assertProjectAccess(projectId, user!);
    if (denied) return denied;

    // 번호 부여 · 생성 · 알림은 서비스가 한다 (화이트보드 승인과 같은 규칙)
    const result = await createCustomerRequirement({ projectId, category, functionName, content, requestDate, requester, solution, applyStatus, remarks, toBeCode });
    if (!result.success) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json(result.data, { status: 201 });
  } catch (error) {
    console.error("고객요구사항 생성 실패:", error);
    return NextResponse.json(
      { error: "고객요구사항을 생성할 수 없습니다." },
      { status: 500 }
    );
  }
}

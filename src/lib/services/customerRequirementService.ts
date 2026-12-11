/**
 * @file src/lib/services/customerRequirementService.ts
 * @description 고객요구사항(요구사항관리) 생성 서비스입니다. 화면 API(/api/customer-requirements)와 화이트보드 승인이 같이 씁니다.
 * 초보자 가이드:
 * - createCustomerRequirement(input): 프로젝트별 마지막 sequence 다음 번호로 RQIT_00001 채번, 프로젝트 멤버 전원에게 알림
 * - 권한 확인(assertProjectAccess)은 호출하는 쪽이 한다. 사업부는 받지 않는다 (DB 기본값 POLE)
 */
import type { ApplyStatus, CustomerRequirement } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export interface CreateCustomerRequirementInput {
  projectId: string;
  functionName: string;
  content: string;
  category?: string | null;
  requestDate?: string | Date | null;
  requester?: string | null;
  solution?: string | null;
  applyStatus?: ApplyStatus | string | null;
  remarks?: string | null;
  toBeCode?: string | null;
}

export async function createCustomerRequirement(
  input: CreateCustomerRequirementInput
): Promise<{ success: true; data: CustomerRequirement & { project: { id: string; name: string } } } | { success: false; error: string; status: number }> {
  if (!input.projectId) return { success: false, error: "프로젝트 ID는 필수입니다.", status: 400 };
  if (!input.functionName?.trim()) return { success: false, error: "기능명은 필수입니다.", status: 400 };
  if (!input.content?.trim()) return { success: false, error: "요구사항 내용은 필수입니다.", status: 400 };
  const project = await prisma.project.findUnique({ where: { id: input.projectId } });
  if (!project) return { success: false, error: "프로젝트를 찾을 수 없습니다.", status: 404 };

  // 다음 관리번호 (RQIT_00001 형식)
  const last = await prisma.customerRequirement.findFirst({ where: { projectId: input.projectId }, orderBy: { sequence: "desc" } });
  const sequence = last ? last.sequence + 1 : 1;
  const code = `RQIT_${String(sequence).padStart(5, "0")}`;

  const requirement = await prisma.customerRequirement.create({
    data: {
      projectId: input.projectId,
      sequence,
      code,
      category: input.category || null,
      functionName: input.functionName,
      content: input.content,
      requestDate: input.requestDate ? new Date(input.requestDate) : null,
      requester: input.requester || null,
      solution: input.solution || null,
      applyStatus: (input.applyStatus || "REVIEWING") as ApplyStatus,
      remarks: input.remarks || null,
      toBeCode: input.toBeCode || null,
    },
    include: { project: { select: { id: true, name: true } } },
  });

  // 프로젝트 팀 멤버 알림 (실패해도 생성은 성공)
  try {
    const members = await prisma.teamMember.findMany({ where: { projectId: input.projectId }, select: { userId: true } });
    if (members.length > 0) {
      await prisma.notification.createMany({
        data: members.map((m) => ({
          userId: m.userId,
          type: "CUSTOMER_REQ_CREATED" as const,
          title: `고객요구사항 등록: ${code}`,
          message: `[${project.name}] "${input.functionName}" 고객요구사항이 등록되었습니다.`,
          link: "/dashboard/customer-requirements",
          relatedId: requirement.id,
          projectId: input.projectId,
          projectName: project.name,
        })),
      });
    }
  } catch (notifError) {
    console.error("알림 생성 실패:", notifError);
  }
  return { success: true, data: requirement };
}

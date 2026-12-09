/**
 * @file src/lib/progress-report/access.ts
 * @description
 * 고객 진행보고 권한 판정 (설계 7장). PM · 우리 멤버 · 고객사를 나눈다.
 *
 * 초보자 가이드:
 * 1. **PM**: ADMIN 또는 프로젝트 OWNER · MANAGER — 설정 · 기준 · 확정
 * 2. **CUSTOMER**: 소속이 CLIENT · HAENGSUNG — 확정 보고서만
 * 3. **MEMBER**: 그 밖의 프로젝트 멤버 — 초안 보기
 * 4. assertProjectAccess 로 멤버인지 먼저 확인한 뒤 쓴다
 */

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { AuthUser } from "@/lib/auth";

export type ProgressRole = "PM" | "MEMBER" | "CUSTOMER";

/** 고객사 소속인가 */
export function isCustomerAffiliation(a: string | null | undefined): boolean {
  return a === "CLIENT" || a === "HAENGSUNG";
}

/** 진행보고 역할 (PM 판정이 고객사 판정보다 먼저) */
export async function getProgressRole(projectId: string, user: AuthUser): Promise<ProgressRole> {
  if (user.role === "ADMIN") return "PM";
  const [member, me] = await Promise.all([
    prisma.teamMember.findUnique({ where: { projectId_userId: { projectId, userId: user.id } }, select: { role: true } }),
    prisma.user.findUnique({ where: { id: user.id }, select: { affiliation: true } }),
  ]);
  if (member && (member.role === "OWNER" || member.role === "MANAGER")) return "PM";
  return isCustomerAffiliation(me?.affiliation) ? "CUSTOMER" : "MEMBER";
}

/** PM 이 아니면 403 */
export async function assertPm(projectId: string, user: AuthUser): Promise<NextResponse | null> {
  return (await getProgressRole(projectId, user)) === "PM"
    ? null
    : NextResponse.json({ error: "진행보고 관리 권한이 없습니다." }, { status: 403 });
}

/** 고객사면 403 (설정 · 초안 조회 막기) */
export async function assertNotCustomer(projectId: string, user: AuthUser): Promise<NextResponse | null> {
  return (await getProgressRole(projectId, user)) === "CUSTOMER"
    ? NextResponse.json({ error: "고객사 계정은 확정된 보고서만 볼 수 있습니다." }, { status: 403 })
    : null;
}

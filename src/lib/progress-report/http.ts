/**
 * @file src/lib/progress-report/http.ts
 * @description
 * 진행보고 API 라우트 공용 도우미 (응답 · projectId 읽기 · WBS 노드 읽기).
 *
 * 초보자 가이드:
 * 1. 로그인 · 프로젝트 권한 확인(requireAuth · assertProjectAccess)은 각 핸들러에 직접 둔다 (route-auth.test 가 핸들러 본문을 검사)
 */

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { toDayOrNull } from "./dates";
import type { WbsNode } from "./input";

export const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

export function readProjectId(url: string): string | null {
  return new URL(url).searchParams.get("projectId");
}

const LEVEL: Record<string, number> = { LEVEL1: 1, LEVEL2: 2, LEVEL3: 3, LEVEL4: 4 };

/** 프로젝트 WBS 를 KST 날짜 노드로 */
export async function loadWbsNodes(projectId: string): Promise<WbsNode[]> {
  const rows = await prisma.wbsItem.findMany({ where: { projectId }, select: { id: true, code: true, name: true, level: true, parentId: true, startDate: true, endDate: true, weight: true, progress: true } });
  return rows.map((w) => ({ id: w.id, code: w.code, name: w.name, level: LEVEL[w.level] ?? 4, parentId: w.parentId, start: toDayOrNull(w.startDate), end: toDayOrNull(w.endDate), weight: w.weight, progress: w.progress }));
}

/** ids 가 모두 이 프로젝트 WBS 인가 */
export async function allWbsInProject(projectId: string, ids: string[]): Promise<boolean> {
  const uniq = [...new Set(ids)];
  if (!uniq.length) return true;
  return (await prisma.wbsItem.count({ where: { projectId, id: { in: uniq } } })) === uniq.length;
}

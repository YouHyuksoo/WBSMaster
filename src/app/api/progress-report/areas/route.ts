/**
 * @file src/app/api/progress-report/areas/route.ts
 * @description
 * 문제 영역 목록 API (2단계: 영역 → 세부). 작업 · 이슈 · 협의가 같이 쓴다.
 *
 * 초보자 가이드:
 * 1. GET: 프로젝트 멤버 누구나 (이슈 · 협의 입력 화면이 쓴다)
 * 2. POST { seed: true }: PM, 영역이 하나도 없을 때만 초기값(설비 · 인프라[네트워크 · 프린터 · 스캐너 · 서버 · DB] · OPCUA · 비즈니스프로세스 · 기능구현)을 만든다
 * 3. PUT { areas: [{id?, name, children: [{id?, name}]}] }: PM, 전체 교체. 쓰는 중인 영역을 지우면 409
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, assertProjectAccess } from "@/lib/auth";
import { assertPm } from "@/lib/progress-report/access";
import { bad, readProjectId } from "@/lib/progress-report/http";
import { DEFAULT_AREAS } from "@/lib/progress-report/defaults";

type AreaIn = { id?: string; name: string; children?: { id?: string; name: string }[] };

async function tree(projectId: string) {
  const rows = await prisma.progressArea.findMany({ where: { projectId }, orderBy: { order: "asc" } });
  return rows.filter((r) => !r.parentId).map((r) => ({ id: r.id, name: r.name, children: rows.filter((c) => c.parentId === r.id).map((c) => ({ id: c.id, name: c.name })) }));
}

export async function GET(request: NextRequest) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;
    const projectId = readProjectId(request.url);
    if (!projectId) return bad("projectId 가 필요합니다.");
    const denied = await assertProjectAccess(projectId, user!);
    if (denied) return denied;
    return NextResponse.json(await tree(projectId));
  } catch (e) {
    console.error("문제 영역 조회 실패:", e);
    return bad("문제 영역을 불러올 수 없습니다.", 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;
    const projectId = readProjectId(request.url);
    if (!projectId) return bad("projectId 가 필요합니다.");
    const denied = await assertProjectAccess(projectId, user!);
    if (denied) return denied;
    const notPm = await assertPm(projectId, user!);
    if (notPm) return notPm;
    if (await prisma.progressArea.count({ where: { projectId } })) return bad("이미 문제 영역이 있습니다.", 409);
    await prisma.$transaction(async (tx) => {
      for (const [i, a] of DEFAULT_AREAS.entries()) {
        const top = await tx.progressArea.create({ data: { projectId, name: a.name, order: i } });
        for (const [j, c] of (a.children ?? []).entries()) await tx.progressArea.create({ data: { projectId, name: c, order: j, parentId: top.id } });
      }
    });
    return NextResponse.json(await tree(projectId), { status: 201 });
  } catch (e) {
    console.error("문제 영역 초기값 생성 실패:", e);
    return bad("문제 영역 초기값을 만들 수 없습니다.", 500);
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
    const { areas } = (await request.json()) as { areas?: AreaIn[] };
    if (!Array.isArray(areas) || areas.some((a) => !a?.name?.trim() || (a.children ?? []).some((c) => !c?.name?.trim()))) return bad("영역 이름을 모두 넣어 주세요.");
    const existing = await prisma.progressArea.findMany({ where: { projectId }, select: { id: true } });
    const keep = new Set(areas.flatMap((a) => [a.id, ...(a.children ?? []).map((c) => c.id)]).filter(Boolean) as string[]);
    if ([...keep].some((id) => !existing.some((e) => e.id === id))) return bad("이 프로젝트의 문제 영역이 아닙니다.");
    const removed = existing.map((e) => e.id).filter((id) => !keep.has(id));
    if (removed.length) {
      const [iss, dis, wa] = await Promise.all([
        prisma.issue.count({ where: { areaId: { in: removed } } }),
        prisma.discussionItem.count({ where: { areaId: { in: removed } } }),
        prisma.progressWbsArea.count({ where: { areaId: { in: removed } } }),
      ]);
      if (iss + dis + wa) return bad(`이슈 · 협의 · 작업에서 쓰는 영역은 지울 수 없습니다 (이슈 ${iss} · 협의 ${dis} · 작업 ${wa}).`, 409);
    }
    await prisma.$transaction(async (tx) => {
      if (removed.length) await tx.progressArea.deleteMany({ where: { id: { in: removed } } });
      for (const [i, a] of areas.entries()) {
        const top = a.id ? await tx.progressArea.update({ where: { id: a.id }, data: { name: a.name.trim(), order: i, parentId: null } }) : await tx.progressArea.create({ data: { projectId, name: a.name.trim(), order: i } });
        for (const [j, c] of (a.children ?? []).entries()) {
          if (c.id) await tx.progressArea.update({ where: { id: c.id }, data: { name: c.name.trim(), order: j, parentId: top.id } });
          else await tx.progressArea.create({ data: { projectId, name: c.name.trim(), order: j, parentId: top.id } });
        }
      }
    });
    return NextResponse.json(await tree(projectId));
  } catch (e) {
    console.error("문제 영역 저장 실패:", e);
    return bad("문제 영역을 저장할 수 없습니다.", 500);
  }
}

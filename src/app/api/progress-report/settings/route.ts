/**
 * @file src/app/api/progress-report/settings/route.ts
 * @description
 * 진행보고 설정 API — 보고서 제목 · 단계 배치 · 마일스톤 더하기/빼기 · 단기 프로젝트 · 작업별 영역.
 *
 * 초보자 가이드:
 * 1. GET: 우리 회사 멤버 (고객사 403). 저장 전이면 초기값(단계 배치 · 단기 프로젝트)을 채워 돌려준다 (saved=false)
 * 2. PUT: PM 만. 보낸 키만 바꾼다
 * 3. WBS · 영역 id 는 같은 프로젝트 것만 받는다
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, assertProjectAccess } from "@/lib/auth";
import { assertNotCustomer, assertPm } from "@/lib/progress-report/access";
import { bad, readProjectId, allWbsInProject } from "@/lib/progress-report/http";
import { DEFAULT_PHASE_CODES, DEFAULT_SPRINT_CODE, DEFAULT_SPRINT_STAGES, PHASES, type Phase } from "@/lib/progress-report/defaults";
import { toDayOrNull } from "@/lib/progress-report/dates";

type Sprint = { wbsId: string; deadline: string; stages: { name: string; start: string | null; end: string | null }[] };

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

    const [setting, sprints, wbsAreas, wbs] = await Promise.all([
      prisma.progressReportSetting.findUnique({ where: { projectId } }),
      prisma.progressSprint.findMany({ where: { projectId }, orderBy: { order: "asc" } }),
      prisma.progressWbsArea.findMany({ where: { projectId }, select: { wbsId: true, areaId: true } }),
      prisma.wbsItem.findMany({ where: { projectId }, select: { id: true, code: true, endDate: true } }),
    ]);
    const idOf = (code: string) => wbs.find((w) => w.code === code)?.id;
    const defaultPhaseMap = PHASES.map((phase) => ({ phase, wbsIds: DEFAULT_PHASE_CODES[phase].map(idOf).filter(Boolean) as string[] }));
    const sw = wbs.find((w) => w.code === DEFAULT_SPRINT_CODE);
    const defaultSprints: Sprint[] = sw ? [{ wbsId: sw.id, deadline: toDayOrNull(sw.endDate) ?? "", stages: DEFAULT_SPRINT_STAGES.map((name) => ({ name, start: null, end: null })) }] : [];
    return NextResponse.json({
      title: setting?.title ?? "", logoUrl: setting?.logoPath ? `/api/uploads/${setting.logoPath}` : null,
      phaseMap: (setting?.phaseMap as { phase: Phase; wbsIds: string[] }[] | null) ?? defaultPhaseMap,
      milestoneInclude: setting?.milestoneInclude ?? [], milestoneExclude: setting?.milestoneExclude ?? [],
      sprints: sprints.length ? sprints.map((s) => ({ wbsId: s.wbsId, deadline: toDayOrNull(s.deadline), stages: s.stages ?? [] })) : defaultSprints,
      wbsAreas: Object.fromEntries(wbsAreas.map((x) => [x.wbsId, x.areaId])),
      saved: { setting: !!setting, sprints: sprints.length > 0 },
    });
  } catch (e) {
    console.error("진행보고 설정 조회 실패:", e);
    return bad("진행보고 설정을 불러올 수 없습니다.", 500);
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

    const body = (await request.json()) as Record<string, unknown>;
    const settingData: Record<string, unknown> = {};
    if (typeof body.title === "string") settingData.title = body.title.trim() || null;
    if (Array.isArray(body.phaseMap)) {
      const pm = (body.phaseMap as { phase: Phase; wbsIds: string[] }[]).filter((p) => PHASES.includes(p.phase)).map((p) => ({ phase: p.phase, wbsIds: Array.isArray(p.wbsIds) ? p.wbsIds.filter((x) => typeof x === "string") : [] }));
      if (!(await allWbsInProject(projectId, pm.flatMap((p) => p.wbsIds)))) return bad("이 프로젝트의 WBS 작업이 아닙니다.");
      settingData.phaseMap = pm;
    }
    for (const k of ["milestoneInclude", "milestoneExclude"] as const) {
      if (Array.isArray(body[k])) {
        const l = (body[k] as unknown[]).filter((x): x is string => typeof x === "string");
        if (!(await allWbsInProject(projectId, l))) return bad("이 프로젝트의 WBS 작업이 아닙니다.");
        settingData[k] = l;
      }
    }
    let sprints: Sprint[] | null = null;
    if (Array.isArray(body.sprints)) {
      sprints = (body.sprints as Sprint[]).filter((s) => s && typeof s.wbsId === "string");
      if (sprints.some((s) => !/^\d{4}-\d{2}-\d{2}$/.test(String(s.deadline)))) return bad("단기 프로젝트 마감일을 넣어 주세요.");
      const day = (v: unknown) => v == null || /^\d{4}-\d{2}-\d{2}$/.test(String(v));
      const stages = sprints.flatMap((s) => (Array.isArray(s.stages) ? s.stages : []));
      if (stages.some((st) => !st || !day(st.start) || !day(st.end))) return bad("단기 프로젝트 단계의 날짜 형식이 올바르지 않습니다.");
      if (stages.some((st) => st.start && st.end && st.start > st.end)) return bad("단기 프로젝트 단계의 시작일이 종료일보다 늦습니다.");
      if (!(await allWbsInProject(projectId, sprints.map((s) => s.wbsId)))) return bad("이 프로젝트의 WBS 작업이 아닙니다.");
    }
    let wbsAreas: { wbsId: string; areaId: string | null }[] | null = null;
    if (Array.isArray(body.wbsAreas)) {
      wbsAreas = (body.wbsAreas as { wbsId: string; areaId: string | null }[]).filter((x) => x && typeof x.wbsId === "string");
      if (!(await allWbsInProject(projectId, wbsAreas.map((x) => x.wbsId)))) return bad("이 프로젝트의 WBS 작업이 아닙니다.");
      const areaIds = [...new Set(wbsAreas.map((x) => x.areaId).filter(Boolean) as string[])];
      if (areaIds.length && (await prisma.progressArea.count({ where: { projectId, id: { in: areaIds } } })) !== areaIds.length) return bad("이 프로젝트의 문제 영역이 아닙니다.");
    }
    await prisma.$transaction(async (tx) => {
      if (Object.keys(settingData).length) await tx.progressReportSetting.upsert({ where: { projectId }, create: { projectId, ...settingData }, update: settingData });
      if (sprints) {
        await tx.progressSprint.deleteMany({ where: { projectId } });
        for (const [i, s] of sprints.entries()) await tx.progressSprint.create({ data: { projectId, wbsId: s.wbsId, deadline: new Date(s.deadline + "T00:00:00+09:00"), stages: s.stages ?? [], order: i } });
      }
      if (wbsAreas) for (const x of wbsAreas) {
        if (x.areaId) await tx.progressWbsArea.upsert({ where: { wbsId: x.wbsId }, create: { projectId, wbsId: x.wbsId, areaId: x.areaId }, update: { areaId: x.areaId } });
        else await tx.progressWbsArea.deleteMany({ where: { projectId, wbsId: x.wbsId } });
      }
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("진행보고 설정 저장 실패:", e);
    return bad("진행보고 설정을 저장할 수 없습니다.", 500);
  }
}

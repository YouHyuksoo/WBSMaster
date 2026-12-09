/**
 * @file src/app/api/progress-report/baseline/route.ts
 * @description
 * 계획 기준 API (설계 4.1). 처음 기준 확정 · 반영 안 된 변경 조회 · 변경 반영.
 *
 * 초보자 가이드:
 * 1. GET: 우리 회사 멤버 — 현재 기준 · 처음 기준 · 반영 안 된 변경(pending) · 변경 기록
 * 2. POST: PM — 기준이 없으면 version 1(처음 기준), 있으면 변경이 있을 때만 version+1 (사유 필수)
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, assertProjectAccess } from "@/lib/auth";
import { assertNotCustomer, assertPm } from "@/lib/progress-report/access";
import { bad, readProjectId, loadWbsNodes } from "@/lib/progress-report/http";
import { diffBaseline, snapshotFromWbs } from "@/lib/progress-report/baseline";
import type { BaselineItem } from "@/lib/progress-report/types";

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

    const [all, wbs] = await Promise.all([
      prisma.progressBaseline.findMany({ where: { projectId }, orderBy: { version: "asc" }, select: { version: true, createdAt: true, reason: true, decidedAt: true, meetingMinuteId: true, items: true, diff: true } }),
      loadWbsNodes(projectId),
    ]);
    const current = all.at(-1);
    return NextResponse.json({
      current: current ? { version: current.version, createdAt: current.createdAt } : null,
      original: all[0] ? { version: 1, createdAt: all[0].createdAt } : null,
      pending: current ? diffBaseline(current.items as unknown as BaselineItem[], snapshotFromWbs(wbs)) : [],
      history: all.slice(1).map((b) => ({ version: b.version, reason: b.reason, decidedAt: b.decidedAt, meetingMinuteId: b.meetingMinuteId, diff: b.diff })),
    });
  } catch (e) {
    console.error("계획 기준 조회 실패:", e);
    return bad("계획 기준을 불러올 수 없습니다.", 500);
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

    const body = (await request.json().catch(() => ({}))) as { reason?: string; decidedAt?: string; meetingMinuteId?: string };
    const [latest, wbs] = await Promise.all([prisma.progressBaseline.findFirst({ where: { projectId }, orderBy: { version: "desc" } }), loadWbsNodes(projectId)]);
    const items = snapshotFromWbs(wbs);
    if (!latest) {
      const b = await prisma.progressBaseline.create({ data: { projectId, version: 1, items: items as object[], createdById: user!.id } });
      return NextResponse.json({ version: b.version }, { status: 201 });
    }
    const diff = diffBaseline(latest.items as unknown as BaselineItem[], items);
    if (!diff.length) return bad("기준에 반영할 WBS 변경이 없습니다.");
    if (!body.reason?.trim()) return bad("계획 변경 사유를 넣어 주세요.");
    if (body.meetingMinuteId && !(await prisma.meetingMinute.findFirst({ where: { id: body.meetingMinuteId, projectId }, select: { id: true } }))) return bad("이 프로젝트의 회의록이 아닙니다.");
    const b = await prisma.progressBaseline.create({
      data: {
        projectId, version: latest.version + 1, items: items as object[], diff: diff as object[], reason: body.reason.trim(),
        decidedAt: body.decidedAt ? new Date(body.decidedAt + "T00:00:00+09:00") : null, meetingMinuteId: body.meetingMinuteId || null, createdById: user!.id,
      },
    });
    return NextResponse.json({ version: b.version }, { status: 201 });
  } catch (e) {
    console.error("계획 기준 저장 실패:", e);
    return bad("계획 기준을 저장할 수 없습니다.", 500);
  }
}

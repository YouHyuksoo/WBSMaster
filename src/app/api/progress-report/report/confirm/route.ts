/**
 * @file src/app/api/progress-report/report/confirm/route.ts
 * @description
 * 고객 진행보고 확정 · 확정 취소 API (설계 4.5). 확정하면 그 주 보고서 모델을 그대로 저장해 다시 받아도 같은 숫자가 나온다.
 *
 * 초보자 가이드:
 * 1. POST { week }: PM, 이번 주 · 지난주만. 채울 것 중 확정 막음(BLOCK)이 있으면 409
 * 2. DELETE ?projectId&week: PM, 확정 취소 (다시 초안으로). 다시 확정할 수 있는 이번 주 · 지난주만
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, assertProjectAccess } from "@/lib/auth";
import { assertPm } from "@/lib/progress-report/access";
import { bad, readProjectId } from "@/lib/progress-report/http";
import { collectReportInput } from "@/lib/progress-report/collect";
import { buildDraft } from "@/lib/progress-report/build";
import { runChecks } from "@/lib/progress-report/checks";
import { currentProjectWeek, parseWeek } from "@/lib/progress-report/report-week";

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
    const body = (await request.json().catch(() => ({}))) as { week?: number };
    const current = await currentProjectWeek(projectId);
    const week = typeof body.week === "number" ? body.week : current;
    if (week === null || current === null) return bad("프로젝트 시작일이 없어 주차를 정할 수 없습니다.");
    if (week !== current && week !== current - 1) return bad("이번 주와 지난주만 확정할 수 있습니다. 그 이전 주차는 진행보고 설정에서 수기 실적으로 넣어 주세요.");
    // 확정본과 자동으로 기록할 WBS 변경 내역은 한 시점의 자료를 쓰고 함께 저장한다.
    return await prisma.$transaction(async tx => {
      const input = await collectReportInput(projectId, week, undefined, tx);
      const checks = runChecks(input);
      const blocks = checks.filter((c) => c.level === "BLOCK");
      if (blocks.length) return NextResponse.json({ error: `확정 막음 ${blocks.length}건을 먼저 채워 주세요.`, checks }, { status: 409 });
      const { model, next } = buildDraft(input);
      if (next) {
        await tx.progressBaseline.create({ data: {
          projectId, version: next.version, createdById: user!.id, items: next.items as object[],
          ...(next.diff.length ? { diff: next.diff as object[], reason: next.reason } : {}),
        } });
      }
      const snapshot = { model: model as object, baselineVersion: model.meta.baselineVersion, confirmedById: user!.id };
      await tx.progressReportSnapshot.upsert({
        where: { projectId_weekNumber: { projectId, weekNumber: week } },
        create: { projectId, weekNumber: week, ...snapshot },
        update: { ...snapshot, confirmedAt: new Date() },
      });
      return NextResponse.json({ ok: true, week });
    }, { isolationLevel: "Serializable", timeout: 15000 });
  } catch (e) {
    if (e && typeof e === "object" && "code" in e && (e.code === "P2034" || e.code === "P2002")) {
      return bad("확정 중에 자료가 바뀌었습니다. 새로고침 후 다시 확정해 주세요.", 409);
    }
    console.error("고객 진행보고 확정 실패:", e);
    return bad("고객 진행보고를 확정할 수 없습니다.", 500);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;
    const projectId = readProjectId(request.url);
    if (!projectId) return bad("projectId 가 필요합니다.");
    const denied = await assertProjectAccess(projectId, user!);
    if (denied) return denied;
    const notPm = await assertPm(projectId, user!);
    if (notPm) return notPm;
    const week = parseWeek(new URL(request.url).searchParams.get("week"));
    if (week === null) return bad("week 가 필요합니다.");
    // 다시 확정할 수 있는 주차(이번 주 · 지난주)만 취소한다 — 오래된 확정본을 지우면 되살릴 수 없다
    const current = await currentProjectWeek(projectId);
    if (current === null || (week !== current && week !== current - 1)) return bad("이번 주와 지난주 확정만 취소할 수 있습니다.");
    await prisma.progressReportSnapshot.deleteMany({ where: { projectId, weekNumber: week } });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("고객 진행보고 확정 취소 실패:", e);
    return bad("확정을 취소할 수 없습니다.", 500);
  }
}

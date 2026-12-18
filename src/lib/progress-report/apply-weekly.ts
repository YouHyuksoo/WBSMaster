/**
 * @file src/lib/progress-report/apply-weekly.ts
 * @description
 * 주간 업무보고를 제출하면 WBS 에 연결된 전주 실적 항목의 진행률을 WBS 진척 · 실제 시작/종료일에 반영하고 기록을 남긴다 (설계 4.3).
 *
 * 초보자 가이드:
 * 1. 같은 WBS 를 여러 사람이 다르게 적으면 마지막 제출 값이 남는다
 * 2. 값이 바뀐 것만 WbsProgressLog 에 남긴다 (누가 · 언제 · 전/후)
 * 3. 진척 0 초과면 실제 시작일(없을 때), 100 이면 실제 종료일 = 제출 시각
 * 4. 보고서와 같은 프로젝트 WBS 만 바꾼다 (회귀: 다른 프로젝트 WBS id 를 연결하면 그 WBS 가 바뀌었다)
 * 5. 바꾼 뒤 상위 WBS 진척을 다시 계산한다 (회귀: 말단만 오르고 대분류 · 전체 실적이 그대로였다)
 * 6. db 를 주면 그 트랜잭션 안에서 돈다 (보고서 상태 변경과 한 묶음, 실패하면 제출도 되돌린다)
 */

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { updateParentProgress } from "@/lib/services/wbsService";

type Db = Prisma.TransactionClient;

async function apply(tx: Db, reportId: string, userId: string, now: Date): Promise<{ updated: number }> {
  const report = await tx.weeklyReport.findUnique({ where: { id: reportId }, select: { projectId: true } });
  if (!report) return { updated: 0 };
  const items = await tx.weeklyReportItem.findMany({
    where: { reportId, type: "PREVIOUS_RESULT", linkedWbsId: { not: null } },
    select: { linkedWbsId: true, progress: true, resultState: true },
  });
  let updated = 0;
  const parents = new Set<string>();
  for (const it of items) {
    // 이월 기본값 또는 상태만 선택한 행의 미입력 0으로 기존 누적 진척을 지우지 않는다.
    if (it.resultState === "UNREPORTED" || (it.resultState && it.progress === 0)) continue;
    const wbs = await tx.wbsItem.findFirst({ where: { id: it.linkedWbsId!, projectId: report.projectId }, select: { id: true, progress: true, actualStartDate: true, parentId: true } });
    if (!wbs) continue;
    const progress = Math.max(0, Math.min(100, Math.round(it.progress)));
    const before = wbs.progress;
    if (before === progress) continue;
    await tx.wbsItem.update({
      where: { id: wbs.id },
      data: {
        progress,
        ...(progress > 0 && !wbs.actualStartDate ? { actualStartDate: now } : {}),
        ...(progress >= 100 ? { actualEndDate: now } : {}),
      },
    });
    await tx.wbsProgressLog.create({ data: { wbsId: wbs.id, userId, reportId, beforeProgress: before, afterProgress: progress } });
    if (wbs.parentId) parents.add(wbs.parentId);
    updated++;
  }
  for (const p of parents) await updateParentProgress(p, tx);
  return { updated };
}

export async function applyWeeklyReportToWbs(reportId: string, userId: string, now: Date = new Date(), db?: Db): Promise<{ updated: number }> {
  if (db) return apply(db, reportId, userId, now);
  return prisma.$transaction((tx) => apply(tx, reportId, userId, now));
}

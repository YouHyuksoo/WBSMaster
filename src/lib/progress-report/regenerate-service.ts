/**
 * @file src/lib/progress-report/regenerate-service.ts
 * @description 확정 취소 없이 계획 기준과 보고서를 함께 갱신한다.
 * 초보자 가이드:
 * 1. revision이 없으면 변경 내용을 미리 보여 주고 쓰지 않는다.
 * 2. 저장할 때 미리보기와 다시 비교하고 차이가 있으면 전체를 취소한다.
 */
import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import type { RegenerationPreview, RegenerationRequest } from "./api-types";
import { describeDiff } from "./baseline";
import { collectReportInput, projectWeekOf } from "./collect";
import { toDay } from "./dates";
import type { ReportModel } from "./model";
import { regenerate, RegenerationConflict } from "./regenerate";

const changed = "보고서나 WBS가 변경되었습니다. 창을 닫고 새로고침한 뒤 다시 확인해 주세요.";

function differences(saved: ReportModel, model: ReportModel) {
  const original = [...saved.slide1.gantt, ...saved.slide2.sprintTasks];
  const before = new Map(original.map(r => [r.key, r]));
  const dates: string[] = [], actuals: string[] = [];
  for (const row of [...model.slide1.gantt, ...model.slide2.sprintTasks]) {
    const old = before.get(row.key);
    const name = "label" in row ? row.label.value : `${row.code.value} ${row.name.value}`;
    if (old?.end.value !== row.end.value) dates.push(`${name} 종료 ${old?.end.value ?? "-"} → ${row.end.value ?? "-"}`);
    if (old?.actual.value !== row.actual.value) actuals.push(`${name} ${old?.actual.value ?? "-"}% → ${row.actual.value ?? "-"}%`);
  }
  return { dates, actuals };
}

export async function regenerateReport(projectId: string, userId: string, request: RegenerationRequest): Promise<RegenerationPreview> {
  const { week, confirmedAt, mode, revision } = request;
  const reason = request.reason?.trim() ?? "";
  return prisma.$transaction(async tx => {
    const snap = await tx.progressReportSnapshot.findUnique({
      where: { projectId_weekNumber: { projectId, weekNumber: week } },
    });
    if (!snap || snap.confirmedAt.toISOString() !== confirmedAt) throw new RegenerationConflict(changed);
    const saved = snap.model as unknown as ReportModel;
    const input = await collectReportInput(projectId, week, saved.meta.asOf, tx);
    const current = input.projectStart && projectWeekOf(input.projectStart, toDay(new Date()));
    if (!current || (week !== current && week !== current - 1)) {
      throw new RegenerationConflict("이번 주와 지난주 확정본만 재생성할 수 있습니다.");
    }
    const { model, diff, next, change } = regenerate(input, saved, mode, reason);
    const rows = differences(saved, model);
    const preview: RegenerationPreview = {
      dates: diff.length ? diff.map(describeDiff) : rows.dates,
      actuals: rows.actuals, newVersion: next?.version ?? null,
      revision: createHash("sha256").update(JSON.stringify([
        projectId, week, mode, snap.id, confirmedAt, model.meta.baselineVersion, diff,
        input.wbs.map(w => [w.id, w.start, w.end, w.progress, w.weight, w.name, w.parentId]).sort(),
        model.slide1.gantt, model.slide2.sprintTasks,
      ])).digest("hex"),
    };
    if (revision === undefined) return preview;
    if (revision !== preview.revision) throw new RegenerationConflict(changed);
    if (next && change) {
      if (!reason) throw new RegenerationConflict("계획 변경 사유를 입력해 주세요.");
      await tx.progressBaseline.create({ data: {
        projectId, version: next.version, items: next.items as object[], diff: diff as object[],
        reason, decidedAt: new Date(change.decidedAt + "T00:00:00+09:00"), createdById: userId,
      } });
    }
    const result = await tx.progressReportSnapshot.updateMany({
      where: { id: snap.id, projectId, weekNumber: week, confirmedAt: snap.confirmedAt },
      data: { model: model as object, baselineVersion: model.meta.baselineVersion, confirmedAt: new Date(), confirmedById: userId },
    });
    if (result.count !== 1) throw new RegenerationConflict(changed);
    return preview;
  }, { isolationLevel: "Serializable", timeout: 15000 });
}

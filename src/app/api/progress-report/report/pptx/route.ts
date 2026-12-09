/**
 * @file src/app/api/progress-report/report/pptx/route.ts
 * @description
 * 고객 진행보고 PPTX 받기 API. 미리보기와 같은 모델(확정본 우선)로 파일을 만든다.
 *
 * 초보자 가이드:
 * 1. GET ?projectId&week — 권한은 보고서 조회와 같다 (고객사는 확정본만)
 * 2. 로고는 업로드 폴더에서 읽는다 (없거나 못 읽으면 로고 없이)
 * 3. 파일 이름은 RFC 5987 로 인코딩 (한글 이름)
 */

import { NextRequest, NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { requireAuth, assertProjectAccess } from "@/lib/auth";
import { getProgressRole } from "@/lib/progress-report/access";
import { bad, readProjectId } from "@/lib/progress-report/http";
import { collectReportInput } from "@/lib/progress-report/collect";
import { buildReport } from "@/lib/progress-report/build";
import { inBounds, parseWeek, weekBounds } from "@/lib/progress-report/report-week";
import { renderPptx, reportFileName, type LogoImage } from "@/lib/progress-report/pptx/render";
import type { ReportModel } from "@/lib/progress-report/model";
import { CONTENT_TYPES, resolveUploadPath } from "@/lib/uploads";

async function loadLogo(rel: string | null): Promise<LogoImage | null> {
  if (!rel || rel.startsWith("http")) return null;
  const abs = resolveUploadPath(rel.replace(/^\/api\/uploads\//, ""));
  const mime = CONTENT_TYPES[path.extname(rel).slice(1).toLowerCase()];
  if (!abs || !mime) return null;
  try { return { bytes: new Uint8Array(await readFile(abs)), mime }; } catch { return null; }
}

export async function GET(request: NextRequest) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;
    const projectId = readProjectId(request.url);
    if (!projectId) return bad("projectId 가 필요합니다.");
    const denied = await assertProjectAccess(projectId, user!);
    if (denied) return denied;
    const role = await getProgressRole(projectId, user!);
    const bounds = await weekBounds(projectId);
    const week = parseWeek(new URL(request.url).searchParams.get("week")) ?? (bounds.current === null ? null : Math.max(1, bounds.current));
    if (week === null) return bad("주차를 정할 수 없습니다.");
    if (!inBounds(week, bounds)) return bad(`1 ~ ${bounds.last}주차만 받을 수 있습니다.`);
    const snap = await prisma.progressReportSnapshot.findUnique({ where: { projectId_weekNumber: { projectId, weekNumber: week } } });
    if (!snap && role === "CUSTOMER") return bad("아직 확정되지 않은 주차입니다.", 404);
    const model = snap ? (snap.model as unknown as ReportModel) : buildReport(await collectReportInput(projectId, week));
    const buf = await renderPptx(model, await loadLogo(model.meta.logo.value));
    const name = reportFileName(model);
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "Content-Disposition": `attachment; filename="progress-report-${week}.pptx"; filename*=UTF-8''${encodeURIComponent(name)}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    console.error("고객 진행보고 PPTX 생성 실패:", e);
    return bad("PPTX 를 만들 수 없습니다.", 500);
  }
}

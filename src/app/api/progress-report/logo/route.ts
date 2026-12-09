/**
 * @file src/app/api/progress-report/logo/route.ts
 * @description
 * 진행보고 로고 업로드 API. 고객 로고를 공개 저장소에 넣지 않으려고 UPLOAD_DIR 에 둔다 (설계 8장).
 *
 * 초보자 가이드:
 * 1. POST FormData file: PM, 이미지(jpg · png · webp · gif) 2MB 이하
 * 2. 저장 경로 progress-report/<projectId>/logo-<시각>.<확장자>, 설정의 logoPath 를 바꾼다
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, assertProjectAccess } from "@/lib/auth";
import { assertPm } from "@/lib/progress-report/access";
import { bad, readProjectId } from "@/lib/progress-report/http";
import { IMAGE_EXTENSIONS, saveUpload, uploadsBlockedReason } from "@/lib/uploads";

const MAX = 2 * 1024 * 1024;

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

    const blocked = uploadsBlockedReason();
    if (blocked) return bad(blocked, 409);
    const file = (await request.formData()).get("file") as File | null;
    if (!file) return bad("파일이 필요합니다.");
    const ext = IMAGE_EXTENSIONS[file.type];
    if (!ext) return bad("jpg · png · webp · gif 만 올릴 수 있습니다.");
    if (file.size > MAX) return bad("로고는 2MB 이하여야 합니다.");
    const rel = `progress-report/${projectId}/logo-${Date.now()}.${ext}`;
    const url = await saveUpload(rel, new Uint8Array(await file.arrayBuffer()));
    await prisma.progressReportSetting.upsert({ where: { projectId }, create: { projectId, logoPath: rel }, update: { logoPath: rel } });
    return NextResponse.json({ logoUrl: url });
  } catch (e) {
    console.error("진행보고 로고 업로드 실패:", e);
    return bad("로고를 올릴 수 없습니다.", 500);
  }
}

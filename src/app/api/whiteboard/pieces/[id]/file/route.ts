/**
 * @file src/app/api/whiteboard/pieces/[id]/file/route.ts
 * @description 화이트보드 그림 · 문서 조각의 원본을 프로젝트 멤버에게만 내려줍니다.
 * 초보자 가이드:
 * - 공개 /api/uploads 는 private/ 를 막으므로 근거 원본은 이 라우트로만 본다.
 * - 그림은 화면에 바로 보이게(inline), 문서는 내려받기(attachment)로 준다. 캐시하지 않는다.
 */
import { NextRequest } from "next/server";
import { requireAuth, assertProjectAccess } from "@/lib/auth";
import { getPieceRow, pieceFile } from "@/lib/whiteboard/pieces";
import { whiteboardErrorResponse } from "@/lib/whiteboard/errors";
import { IMAGE_TYPES } from "@/lib/whiteboard/piece-rules";

type RouteParams = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: RouteParams) {
  const { user, error } = await requireAuth();
  if (error) return error;
  const { id } = await params;
  try {
    const row = await getPieceRow(id);
    const denied = await assertProjectAccess(row.projectId, user!);
    if (denied) return denied;
    const data = await pieceFile(row);
    const isImage = IMAGE_TYPES.includes(row.mimeType ?? "");
    const name = encodeURIComponent(row.fileName ?? "file");
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": isImage ? row.mimeType! : "application/octet-stream",
        "Content-Disposition": `${isImage ? "inline" : "attachment"}; filename*=UTF-8''${name}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "sandbox",
      },
    });
  } catch (e) {
    return whiteboardErrorResponse(e);
  }
}

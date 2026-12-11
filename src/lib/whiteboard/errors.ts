/**
 * @file src/lib/whiteboard/errors.ts
 * @description 화이트보드 업무 오류와 라우트 응답 변환입니다.
 * 초보자 가이드: 서버 로직은 WhiteboardError(문구, 상태코드)를 던지고, 라우트는 whiteboardErrorResponse 로 JSON 응답을 만든다.
 */
import { NextResponse } from "next/server";
import { IntakeError } from "@/lib/chat-intake/types";

export class WhiteboardError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

/** 알려진 오류면 { error } JSON, 아니면 다시 던진다 (500 은 Next 가 처리) */
export function whiteboardErrorResponse(e: unknown): NextResponse {
  if (e instanceof WhiteboardError || e instanceof IntakeError) {
    return NextResponse.json({ error: e.message }, { status: e.status });
  }
  throw e;
}

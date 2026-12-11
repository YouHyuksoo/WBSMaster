/**
 * @file src/app/dashboard/whiteboard/types.ts
 * @description 화이트보드 화면의 공통 타입 · 유형별 색 · 상태 이름입니다.
 * 초보자 가이드:
 * - 서버 응답 타입(PieceView · RunView)은 src/lib/whiteboard/client.ts 에서 가져온다.
 * - 색은 파스텔 대신 반투명 토큰(bg-색-500/10)을 쓴다 (파스텔 증가는 테스트가 막는다).
 */
import type { CandidateType } from "@/lib/whiteboard/candidate-schema";

export type { PieceView, RunView, ApproveResult } from "@/lib/whiteboard/client";
export type CandidateView = import("@/lib/whiteboard/client").RunView["candidates"][number];

export const TYPE_STYLE: Record<CandidateType, { label: string; icon: string; chip: string; bar: string }> = {
  REQUIREMENT: { label: "요구사항", icon: "contact_page", chip: "bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border-cyan-500/40", bar: "border-l-cyan-500" },
  FIELD_ISSUE: { label: "이슈사항", icon: "support_agent", chip: "bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/40", bar: "border-l-red-500" },
  DISCUSSION: { label: "협의요청", icon: "forum", chip: "bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-500/40", bar: "border-l-violet-500" },
  TASK: { label: "TASK", icon: "view_kanban", chip: "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/40", bar: "border-l-blue-500" },
  MEETING_MINUTE: { label: "회의록", icon: "event_note", chip: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/40", bar: "border-l-emerald-500" },
  NONE: { label: "기타", icon: "inventory_2", chip: "bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-500/40", bar: "border-l-slate-400" },
};

export const PIECE_STATUS: Record<string, { label: string; chip: string }> = {
  NEW: { label: "미분류", chip: "bg-slate-500/10 text-slate-600 dark:text-slate-300" },
  CANDIDATE: { label: "후보 생성", chip: "bg-amber-500/10 text-amber-700 dark:text-amber-300" },
  REGISTERED: { label: "등록됨", chip: "bg-green-500/10 text-green-700 dark:text-green-300" },
  DONE: { label: "분류 끝", chip: "bg-slate-500/10 text-slate-500 dark:text-slate-400" },
};

export const PIECE_ICON: Record<string, string> = { TEXT: "chat", IMAGE: "image", FILE: "description" };

/** 등록 항목 → 이동할 화면 */
export const ENTITY_HREF: Record<string, string> = {
  REQUIREMENT: "/dashboard/customer-requirements",
  FIELD_ISSUE: "/dashboard/field-issues",
  DISCUSSION: "/dashboard/discussion-items",
  TASK: "/dashboard/kanban",
  MEETING_MINUTE: "/dashboard/meeting-minutes",
};

export const fmtTime = (d: string | Date) => {
  const t = new Date(d);
  return `${String(t.getMonth() + 1).padStart(2, "0")}/${String(t.getDate()).padStart(2, "0")} ${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`;
};

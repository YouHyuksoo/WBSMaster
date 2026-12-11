/**
 * @file src/components/whiteboard/WhiteboardEvidence.tsx
 * @description 등록된 요구사항 · 이슈사항 · 협의요청 · TASK 의 수정 창에 "화이트보드 근거" 조각을 보여 줍니다.
 * 초보자 가이드:
 * - 화이트보드에서 승인해 만든 항목만 근거가 있다. 근거가 없으면 아무것도 그리지 않는다.
 * - 칩을 누르면 화이트보드 화면에서 그 조각을 강조해 연다 (/dashboard/whiteboard?piece=<id>).
 */
"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { whiteboardApi } from "@/lib/whiteboard/client";
import type { CandidateType } from "@/lib/whiteboard/candidate-schema";

const KIND_ICON: Record<string, string> = { TEXT: "chat", IMAGE: "image", FILE: "description" };

export function WhiteboardEvidence({ entityType, entityId }: { entityType: Exclude<CandidateType, "NONE">; entityId: string }) {
  const { data } = useQuery({
    queryKey: ["whiteboard-evidence", entityType, entityId],
    queryFn: () => whiteboardApi.evidence(entityType, entityId),
    staleTime: 60_000,
  });
  if (!data?.length) return null;
  return (
    <div className="mt-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-500/5 p-3">
      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
        <span className="material-symbols-outlined text-[16px]">developer_board</span>
        화이트보드 근거
      </div>
      <div className="flex flex-wrap gap-1.5">
        {data.map((e) => (
          <Link
            key={e.pieceId}
            href={`/dashboard/whiteboard?piece=${e.pieceId}`}
            title={e.quote ?? e.label}
            className="inline-flex items-center gap-1 max-w-[240px] rounded-full border border-sky-500/40 bg-sky-500/10 px-2 py-0.5 text-xs text-sky-700 dark:text-sky-300 hover:bg-sky-500/20"
          >
            <span className="material-symbols-outlined text-[14px]">{KIND_ICON[e.kind] ?? "sticky_note_2"}</span>
            <span className="truncate">{e.label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

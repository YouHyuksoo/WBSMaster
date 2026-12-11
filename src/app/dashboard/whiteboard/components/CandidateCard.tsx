/**
 * @file src/app/dashboard/whiteboard/components/CandidateCard.tsx
 * @description 분류 후보 카드 하나 (유형 · 제목 · 근거 칩 · 비슷한 항목 · 승인/고치기/버림).
 * 초보자 가이드:
 * - 필수 필드가 비면 [승인]이 꺼지고 "누락: …" 이 보인다. [고치기]로 채운 뒤 승인한다.
 * - 기타(NONE) 후보는 등록하지 않으므로 [승인] 대신 [확인](정리)만 있다.
 * - 근거 칩을 누르면 왼쪽 조각 보드에서 그 조각을 강조한다.
 */
"use client";

import Link from "next/link";
import { Icon } from "@/components/ui";
import { FIELD_LABELS, missingFields } from "@/lib/whiteboard/candidate-schema";
import { ENTITY_HREF, PIECE_ICON, TYPE_STYLE, type CandidateView } from "../types";

export interface CandidateHandlers {
  onApprove: (id: string) => void;
  onEdit: (c: CandidateView) => void;
  onDiscard: (id: string) => void;
  onConfirmNone: (id: string) => void;
  onFocusPiece: (pieceId: string) => void;
}

const BTN = "rounded-md px-2 py-1 text-xs border";

export function CandidateCard({ c, busy, ...h }: { c: CandidateView; busy: boolean } & CandidateHandlers) {
  const style = TYPE_STYLE[c.type];
  const missing = missingFields(c.type, c.fields);
  const similar = (c.similar as { type: string; id: string; code: string | null; title: string }[]) ?? [];
  // 멈춤(stalled): 등록 도중 서버가 꺼져 2분 넘게 "등록 중" 인 후보. 이미 등록됐는지 확인한 뒤 다시 승인하거나 버린다
  const pending = c.status === "PENDING" || !!c.stalled;
  return (
    <article aria-label={c.title} className={`rounded-lg border border-border dark:border-border-dark border-l-4 ${style.bar} bg-background-white dark:bg-surface-dark p-2.5 text-sm ${pending ? "" : "opacity-70"}`}>
      <div className="flex items-start gap-2">
        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] ${style.chip}`}>{style.label}</span>
        <span className="min-w-0 flex-1 font-medium text-text dark:text-white break-words">{c.title}</span>
        {pending && (
          <span className="flex shrink-0 gap-1">
            {c.type === "NONE" ? (
              <button type="button" className={`${BTN} border-border text-text-secondary`} disabled={busy} onClick={() => h.onConfirmNone(c.id)}>확인</button>
            ) : (
              <button type="button" className={`${BTN} border-primary bg-primary text-white disabled:opacity-40`} disabled={busy || missing.length > 0}
                title={missing.length ? `누락: ${missing.map((k) => FIELD_LABELS[k] ?? k).join(", ")}` : undefined} onClick={() => h.onApprove(c.id)}>승인</button>
            )}
            {!c.stalled && <button type="button" className={`${BTN} border-border text-text dark:text-white`} disabled={busy} onClick={() => h.onEdit(c)}>고치기</button>}
            <button type="button" className={`${BTN} border-border text-text-secondary`} disabled={busy} onClick={() => h.onDiscard(c.id)}>버림</button>
          </span>
        )}
        {c.status === "APPROVED" && c.entityType && (
          <Link href={ENTITY_HREF[c.entityType] ?? "#"} className="shrink-0 rounded-full bg-green-500/10 px-2 py-0.5 text-[11px] text-green-700 dark:text-green-300">
            등록됨 {c.entityCode ?? ""}
          </Link>
        )}
        {c.status === "DISCARDED" && (
          <span className="shrink-0 text-[11px] text-text-secondary">{c.discardReason === "SUPERSEDED" ? "다시 분류로 대체됨" : c.discardReason === "NONE" ? "확인함" : "버림"}</span>
        )}
        {c.status === "APPROVING" && !c.stalled && <span className="shrink-0 text-[11px] text-text-secondary">등록 중…</span>}
      </div>
      {c.reason && <p className="mt-1 text-xs text-text-secondary">{c.reason}</p>}
      {c.stalled && <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">등록이 도중에 멈췄습니다. 등록 화면에 이미 생겼는지 먼저 확인하고, 있으면 [버림], 없으면 [승인]을 다시 누르세요.</p>}
      {pending && missing.length > 0 && c.type !== "NONE" && (
        <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">누락: {missing.map((k) => FIELD_LABELS[k] ?? k).join(", ")}</p>
      )}
      {c.imageUnread && <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">그림은 읽지 못함 — 그림 내용은 직접 확인하세요.</p>}
      <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[11px]">
        <span className="text-text-secondary">근거</span>
        {c.evidence.map((e) => (
          <button key={e.pieceId} type="button" title={e.quote ?? e.label} onClick={() => h.onFocusPiece(e.pieceId)}
            className="inline-flex max-w-[200px] items-center gap-1 rounded-full border border-border dark:border-border-dark px-2 py-0.5 text-text dark:text-white hover:border-primary">
            <Icon name={PIECE_ICON[e.kind] ?? "sticky_note_2"} size="xs" />
            <span className="truncate">{e.label}</span>
          </button>
        ))}
      </div>
      {pending && similar.length > 0 && (
        <p className="mt-1 text-[11px] text-text-secondary">비슷한 항목: {similar.map((s) => s.code ?? s.title).join(", ")}</p>
      )}
    </article>
  );
}

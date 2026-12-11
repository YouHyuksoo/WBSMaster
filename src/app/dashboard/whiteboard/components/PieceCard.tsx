/**
 * @file src/app/dashboard/whiteboard/components/PieceCard.tsx
 * @description 화이트보드 조각 카드 하나 (선택 · 상태 · 등록 번호 · 보관 · 삭제 · 고치기).
 * 초보자 가이드:
 * - 등록됨이면 등록 번호(TASK 는 제목) 칩을 누르면 그 관리 화면으로 간다.
 * - 버튼은 서버가 준 permissions 대로만 보인다 (삭제: 넣은 사람 · 관리자이고 근거로 안 쓰인 조각, 고치기: 넣은 사람이고 등록 근거가 되기 전).
 * - highlighted 는 근거 칩이나 ?piece= 로 들어왔을 때 강조 표시.
 */
"use client";

import { useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui";
import { whiteboardApi } from "@/lib/whiteboard/client";
import { ENTITY_HREF, PIECE_ICON, PIECE_STATUS, TYPE_STYLE, fmtTime, type PieceView } from "../types";
import type { CandidateType } from "@/lib/whiteboard/candidate-schema";

interface Props {
  piece: PieceView;
  selected: boolean;
  highlighted: boolean;
  onToggle: (id: string) => void;
  onArchive: (id: string, archived: boolean) => void;
  onDelete: (id: string) => void;
  onSaveText: (id: string, text: string) => void;
}

export function PieceCard({ piece: p, selected, highlighted, onToggle, onArchive, onDelete, onSaveText }: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(p.text ?? "");
  const [expanded, setExpanded] = useState(false);
  const status = PIECE_STATUS[p.status];
  const border = highlighted ? "border-amber-500 ring-2 ring-amber-500/40" : selected ? "border-primary" : "border-border dark:border-border-dark";
  const body = p.text ?? "";

  return (
    <div id={`piece-${p.id}`} className={`rounded-lg border bg-background-white dark:bg-surface-dark p-2.5 text-sm ${border}`}>
      <div className="flex items-start gap-2">
        <input type="checkbox" aria-label={`조각 선택: ${p.title ?? p.fileName ?? "글"}`} checked={selected} onChange={() => onToggle(p.id)} disabled={!!p.archivedAt} className="mt-1" />
        <Icon name={PIECE_ICON[p.kind] ?? "sticky_note_2"} size="xs" className="mt-0.5 text-text-secondary" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate font-medium text-text dark:text-white">{p.title || p.fileName || (p.kind === "TEXT" ? "글" : "조각")}</span>
            <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] ${status.chip}`}>{status.label}</span>
          </div>
          <div className="text-[11px] text-text-secondary">{p.createdByName ?? "?"} · {fmtTime(p.createdAt)}</div>
        </div>
      </div>

      {p.kind === "IMAGE" && p.hasFile && (
        <a href={whiteboardApi.pieces.fileUrl(p.id)} target="_blank" rel="noreferrer" className="mt-2 block">
          {/* eslint-disable-next-line @next/next/no-img-element -- 인증 라우트 원본이라 next/image 최적화를 쓰지 않는다 */}
          <img src={whiteboardApi.pieces.fileUrl(p.id)} alt={p.fileName ?? "그림"} className="max-h-48 w-auto rounded border border-border dark:border-border-dark" />
        </a>
      )}
      {p.kind === "FILE" && (
        <a href={whiteboardApi.pieces.fileUrl(p.id)} className="mt-2 inline-flex items-center gap-1 text-xs text-primary hover:underline">
          <Icon name="download" size="xs" /> 원본 내려받기 ({Math.round((p.size ?? 0) / 1024)}KB)
        </a>
      )}
      {editing ? (
        <div className="mt-2 space-y-1">
          <textarea aria-label="조각 글 고치기" value={draft} onChange={(e) => setDraft(e.target.value)} className="w-full min-h-24 field-sizing-content px-2 py-1 rounded border border-border dark:border-border-dark bg-surface dark:bg-background-dark text-sm" />
          <div className="flex justify-end gap-2 text-xs">
            <button type="button" onClick={() => setEditing(false)} className="text-text-secondary hover:underline">취소</button>
            <button type="button" onClick={() => { onSaveText(p.id, draft); setEditing(false); }} className="text-primary hover:underline">저장</button>
          </div>
        </div>
      ) : body ? (
        <p className={`mt-2 whitespace-pre-wrap break-words text-text-secondary ${expanded ? "" : "line-clamp-4"}`}>{body}</p>
      ) : null}

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {p.entities.map((e) => (
          <Link key={e.id} href={ENTITY_HREF[e.type] ?? "#"} className={`rounded-full border px-2 py-0.5 text-[11px] ${TYPE_STYLE[e.type as CandidateType]?.chip ?? ""}`}>
            {TYPE_STYLE[e.type as CandidateType]?.label} {e.code ?? e.title}
          </Link>
        ))}
        <span className="flex-1" />
        {body.length > 200 && !editing && (
          <button type="button" onClick={() => setExpanded(!expanded)} className="text-[11px] text-text-secondary hover:underline">{expanded ? "접기" : "더 보기"}</button>
        )}
        {p.permissions.canEdit && p.kind === "TEXT" && !editing && (
          <button type="button" onClick={() => { setDraft(p.text ?? ""); setEditing(true); }} className="text-[11px] text-text-secondary hover:underline">고치기</button>
        )}
        <button type="button" onClick={() => onArchive(p.id, !p.archivedAt)} className="text-[11px] text-text-secondary hover:underline">{p.archivedAt ? "되살리기" : "보관"}</button>
        {p.permissions.canDelete && (
          <button type="button" onClick={() => onDelete(p.id)} className="text-[11px] text-red-600 dark:text-red-400 hover:underline">삭제</button>
        )}
      </div>
    </div>
  );
}

/**
 * @file src/app/dashboard/whiteboard/components/PieceBoard.tsx
 * @description 화이트보드 왼쪽: 조각 넣기 칸 · 필터 · 조각 목록 · [선택한 N개 AI 분류].
 * 초보자 가이드:
 * - 필터: 상태(미분류 · 후보 생성 · 등록됨 · 분류 끝), 내가 넣은 것만, 글 검색, 보관함 보기.
 * - 고른 조각을 한 번에 분류해야 같은 일을 한 후보로 묶을 수 있다 (최대 20개).
 */
"use client";

import { Button, Icon, Input } from "@/components/ui";
import { PieceInput } from "./PieceInput";
import { PieceCard } from "./PieceCard";
import { PIECE_STATUS, type PieceView } from "../types";

export interface PieceFilterState { status: string; mine: boolean; q: string; archived: boolean }

interface Props {
  pieces: PieceView[];
  isLoading: boolean;
  filter: PieceFilterState;
  onFilter: (f: PieceFilterState) => void;
  selected: string[];
  highlighted: string[];
  onToggle: (id: string) => void;
  onSelectAllNew: () => void;
  onClearSelection: () => void;
  onClassify: () => void;
  classifying: boolean;
  adding: boolean;
  onAddText: (text: string, title?: string) => void;
  onAddFile: (file: File) => void;
  onArchive: (id: string, archived: boolean) => void;
  onDelete: (id: string) => void;
  onSaveText: (id: string, text: string) => void;
}

const SELECT = "px-2 py-1.5 rounded-lg bg-surface dark:bg-surface-dark border border-border dark:border-border-dark text-sm text-text dark:text-white";

export function PieceBoard(props: Props) {
  const { pieces, filter, onFilter, selected } = props;
  return (
    <section aria-label="조각 보드" className="flex min-w-0 flex-col gap-3">
      <div className="flex items-center gap-2 text-sm font-semibold text-text dark:text-white">
        <Icon name="sticky_note_2" size="xs" className="text-primary" /> 조각 보드
        <span className="text-xs font-normal text-text-secondary">{pieces.length}개</span>
      </div>
      <PieceInput onAddText={props.onAddText} onAddFile={props.onAddFile} busy={props.adding} />
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-48"><Input leftIcon="search" placeholder="글 검색" value={filter.q} onChange={(e) => onFilter({ ...filter, q: e.target.value })} /></div>
        <select aria-label="조각 상태" className={SELECT} value={filter.status} onChange={(e) => onFilter({ ...filter, status: e.target.value })}>
          <option value="">전체 상태</option>
          {Object.entries(PIECE_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <label className="flex items-center gap-1 text-sm text-text-secondary"><input type="checkbox" checked={filter.mine} onChange={(e) => onFilter({ ...filter, mine: e.target.checked })} />내가 넣은 것만</label>
        <label className="flex items-center gap-1 text-sm text-text-secondary"><input type="checkbox" checked={filter.archived} onChange={(e) => onFilter({ ...filter, archived: e.target.checked })} />보관함</label>
      </div>
      <div className="flex items-center gap-2 text-xs">
        <button type="button" onClick={props.onSelectAllNew} className="text-primary hover:underline">미분류 모두 고르기</button>
        {selected.length > 0 && <button type="button" onClick={props.onClearSelection} className="text-text-secondary hover:underline">선택 풀기</button>}
      </div>
      <div className="flex flex-col gap-2">
        {props.isLoading && <p className="p-6 text-center text-sm text-text-secondary">불러오는 중…</p>}
        {!props.isLoading && pieces.length === 0 && (
          <p className="p-6 text-center text-sm text-text-secondary">조각이 없습니다. 위 칸에 메신저 대화나 캡처를 붙여 넣으세요.</p>
        )}
        {pieces.map((p) => (
          <PieceCard key={p.id} piece={p} selected={selected.includes(p.id)} highlighted={props.highlighted.includes(p.id)}
            onToggle={props.onToggle} onArchive={props.onArchive} onDelete={props.onDelete} onSaveText={props.onSaveText} />
        ))}
      </div>
      <div className="sticky bottom-0 bg-background dark:bg-background-dark pt-1">
        <Button variant="primary" leftIcon="auto_awesome" className="w-full" onClick={props.onClassify} disabled={!selected.length || props.classifying}>
          {props.classifying ? "분류 시작 중…" : `선택한 ${selected.length}개 AI 분류`}
        </Button>
      </div>
    </section>
  );
}

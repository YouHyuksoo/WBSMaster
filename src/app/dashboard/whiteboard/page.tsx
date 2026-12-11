/**
 * @file src/app/dashboard/whiteboard/page.tsx
 * @description 화이트보드 화면: 원재료 조각을 모으고, 골라서 AI 로 분류하고, 승인한 후보만 각 관리 화면에 등록한다.
 * 초보자 가이드:
 * - 왼쪽 조각 보드(넣기 · 필터 · 선택 · AI 분류), 오른쪽 분류 후보(실행 묶음별 승인 · 고치기 · 버림). 넓은 화면은 좌우, 좁으면 위아래.
 * - 조각은 등록 뒤에도 근거로 남는다. ?piece=<id> 로 들어오면 그 조각을 강조한다 (등록 항목의 "화이트보드 근거" 칩).
 * - 설계: docs/specs/2026-12-11-whiteboard-design.md
 */
"use client";

import { useDeferredValue, useState } from "react";
import { ConfirmModal, Icon, StatStrip, StatTile, useToast } from "@/components/ui";
import { useProject } from "@/contexts";
import { QueryParamWatcher } from "@/components/common/QueryParamWatcher";
import { useWhiteboardAction, useWhiteboardPieces, useWhiteboardRuns } from "@/hooks/useWhiteboard";
import { whiteboardApi } from "@/lib/whiteboard/client";
import type { CandidateType } from "@/lib/whiteboard/candidate-schema";
import { CandidateEditModal, CandidatePanel, PieceBoard, type PieceFilterState } from "./components";
import type { CandidateView } from "./types";

const EMPTY_FILTER: PieceFilterState = { status: "", mine: false, q: "", archived: false };
const message = (e: unknown) => (e instanceof Error ? e.message : "요청에 실패했습니다.");

export default function WhiteboardPage() {
  const { selectedProjectId: projectId } = useProject();
  const toast = useToast();
  const [filter, setFilter] = useState<PieceFilterState>(EMPTY_FILTER);
  const q = useDeferredValue(filter.q);
  const [mineRuns, setMineRuns] = useState(false);
  // 고른 조각은 그 프로젝트에서만 유효하다 (프로젝트를 바꾸면 비어 보임)
  const [picked, setPicked] = useState<{ projectId: string; ids: string[] }>({ projectId: "", ids: [] });
  const selected = picked.projectId === projectId ? picked.ids : [];
  const setSelected = (fn: string[] | ((s: string[]) => string[])) =>
    setPicked({ projectId, ids: typeof fn === "function" ? fn(selected) : fn });
  const [highlighted, setHighlighted] = useState<string[]>([]);
  const [editing, setEditing] = useState<CandidateView | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [busyIds, setBusyIds] = useState<string[]>([]);

  const all = useWhiteboardPieces({ projectId });
  const pieces = useWhiteboardPieces({ projectId, status: filter.status || undefined, mine: filter.mine, q: q || undefined, archived: filter.archived });
  const runs = useWhiteboardRuns(projectId, mineRuns);

  const run = async <T,>(id: string, fn: () => Promise<T>, ok?: (r: T) => void) => {
    setBusyIds((b) => [...b, id]);
    try { const r = await fn(); ok?.(r); } catch (e) { toast.error(message(e)); } finally { setBusyIds((b) => b.filter((x) => x !== id)); }
  };
  const addText = useWhiteboardAction((a: { text: string; title?: string }) => whiteboardApi.pieces.createText(projectId, a.text, a.title));
  const addFile = useWhiteboardAction((f: File) => whiteboardApi.pieces.createFile(projectId, f));
  const startRun = useWhiteboardAction((ids: string[]) => whiteboardApi.runs.start(projectId, ids));
  const approve = useWhiteboardAction((id: string) => whiteboardApi.candidates.approve(id));
  const approveAll = useWhiteboardAction((runId: string) => whiteboardApi.runs.approveAll(runId));
  const patchCand = useWhiteboardAction((a: { id: string; patch: Parameters<typeof whiteboardApi.candidates.update>[1] }) => whiteboardApi.candidates.update(a.id, a.patch));
  const patchPiece = useWhiteboardAction((a: { id: string; patch: Parameters<typeof whiteboardApi.pieces.update>[1] }) => whiteboardApi.pieces.update(a.id, a.patch));
  const removePiece = useWhiteboardAction((id: string) => whiteboardApi.pieces.remove(id));

  const focusPiece = (id: string | null) => {
    if (!id) return;
    setHighlighted([id]);
    if (!pieces.data?.some((p) => p.id === id)) setFilter(EMPTY_FILTER);
    setTimeout(() => document.getElementById(`piece-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 300);
  };
  const counts = (s: string) => all.data?.filter((p) => p.status === s).length ?? 0;

  return (
    <div className="p-6 space-y-6">
      <QueryParamWatcher name="piece" onChange={focusPiece} />
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Icon name="developer_board" className="text-[#00f3ff]" />
            <span className="tracking-wider bg-clip-text text-transparent bg-gradient-to-r from-[#00f3ff] to-[#fa00ff]">WHITEBOARD</span>
            <span className="text-slate-400 text-sm font-normal ml-1">/ 화이트보드</span>
          </h1>
          <p className="text-text-secondary mt-1">메신저 · 회의 메모 · 캡처 · 문서를 모아 두고, 골라서 AI 로 분류한 뒤 승인한 것만 등록합니다</p>
        </div>
      </div>

      {!projectId && (
        <div className="flex items-center gap-3 p-4 bg-warning/10 border border-warning/20 rounded-lg">
          <Icon name="warning" className="text-warning" />
          <p className="text-sm text-warning">프로젝트를 선택해주세요. 상단 헤더에서 프로젝트를 선택할 수 있습니다.</p>
        </div>
      )}

      {projectId && (
        <>
          <StatStrip>
            <StatTile icon="sticky_note_2" label="미분류" value={counts("NEW")} title="아직 분류하지 않은 조각" />
            <StatTile icon="pending_actions" tone="text-warning" label="후보 생성" value={counts("CANDIDATE")} title="처리 안 된 후보가 있는 조각" />
            <StatTile icon="check_circle" tone="text-success" label="등록됨" value={counts("REGISTERED")} title="승인돼 등록 항목의 근거가 된 조각" />
          </StatStrip>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
            <PieceBoard
              pieces={pieces.data ?? []} isLoading={pieces.isLoading} filter={filter} onFilter={setFilter}
              selected={selected} highlighted={highlighted}
              onToggle={(id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))}
              onSelectAllNew={() => setSelected((pieces.data ?? []).filter((p) => p.status === "NEW" && !p.archivedAt).map((p) => p.id).slice(0, 20))}
              onClearSelection={() => setSelected([])}
              classifying={startRun.isPending} adding={addText.isPending || addFile.isPending}
              onClassify={() => startRun.mutate(selected, { onSuccess: () => { setSelected([]); toast.success("AI 분류를 시작했습니다. 오른쪽에 후보가 나타납니다."); }, onError: (e) => toast.error(message(e)) })}
              onAddText={(text, title) => addText.mutate({ text, title }, { onError: (e) => toast.error(message(e)) })}
              onAddFile={(f) => addFile.mutate(f, { onError: (e) => toast.error(`${f.name}: ${message(e)}`) })}
              onArchive={(id, archived) => patchPiece.mutate({ id, patch: { archived } }, { onError: (e) => toast.error(message(e)) })}
              onDelete={(id) => setDeleting(id)}
              onSaveText={(id, text) => patchPiece.mutate({ id, patch: { text } }, { onError: (e) => toast.error(message(e)) })}
            />
            <CandidatePanel
              runs={runs.data ?? []} mine={mineRuns} onToggleMine={setMineRuns} busyIds={busyIds}
              onApprove={(id) => run(id, () => approve.mutateAsync(id), (r) => toast.success(`등록했습니다: ${r.entityCode ?? r.title}`))}
              onApproveAll={(runId) => run(runId, () => approveAll.mutateAsync(runId), (r) => {
                toast.success(`${r.approved.length}건 등록${r.skipped.length ? `, ${r.skipped.length}건은 누락 · 오류로 건너뜀` : ""}`);
              })}
              onEdit={setEditing}
              onDiscard={(id) => run(id, () => patchCand.mutateAsync({ id, patch: { discard: true } }))}
              onConfirmNone={(id) => run(id, () => patchCand.mutateAsync({ id, patch: { confirmNone: true } }))}
              onFocusPiece={focusPiece}
            />
          </div>
        </>
      )}

      {editing && (
        <CandidateEditModal candidate={editing} saving={patchCand.isPending} onClose={() => setEditing(null)}
          onSave={(patch: { type: CandidateType; title: string; fields: Record<string, unknown> }) =>
            patchCand.mutate({ id: editing.id, patch }, { onSuccess: () => setEditing(null), onError: (e) => toast.error(message(e)) })} />
      )}
      <ConfirmModal
        isOpen={!!deleting}
        onCancel={() => setDeleting(null)}
        onConfirm={() => { if (deleting) removePiece.mutate(deleting, { onError: (e) => toast.error(message(e)) }); setDeleting(null); }}
        title="조각 삭제"
        message="이 조각과 원본 파일을 지웁니다. 되돌릴 수 없습니다."
        confirmText="삭제"
        variant="danger"
      />
    </div>
  );
}

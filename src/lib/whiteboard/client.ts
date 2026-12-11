/**
 * @file src/lib/whiteboard/client.ts
 * @description 화이트보드 API 를 부르는 브라우저용 함수 모음입니다 (api.ts 가 커서 따로 둔다).
 * 초보자 가이드: 오류는 api.ts 의 handleResponse 가 ApiError 로 바꾸고, 401 이면 로그인 화면으로 보낸다.
 */
import { handleResponse } from "@/lib/api";
import type { PieceView } from "./pieces";
import type { RunView } from "./classify";
import type { ApproveResult } from "./approve";

export type { PieceView, RunView, ApproveResult };
export interface EvidenceItem { pieceId: string; kind: string; label: string; quote: string | null }
export interface PieceQuery { projectId: string; status?: string; mine?: boolean; q?: string; archived?: boolean }

const json = (method: string, body?: unknown): RequestInit => ({
  method, credentials: "include", headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body),
});
const qs = (o: Record<string, string | undefined>) => new URLSearchParams(Object.entries(o).filter(([, v]) => v) as [string, string][]).toString();

export const whiteboardApi = {
  pieces: {
    list: (q: PieceQuery) =>
      fetch(`/api/whiteboard/pieces?${qs({ projectId: q.projectId, status: q.status, mine: q.mine ? "1" : undefined, q: q.q, archived: q.archived ? "1" : undefined })}`, { credentials: "include" })
        .then((r) => handleResponse<PieceView[]>(r)),
    createText: (projectId: string, text: string, title?: string) =>
      fetch("/api/whiteboard/pieces", json("POST", { projectId, text, title })).then((r) => handleResponse<PieceView>(r)),
    createFile: (projectId: string, file: File, title?: string) => {
      const form = new FormData();
      form.append("projectId", projectId);
      form.append("file", file);
      if (title) form.append("title", title);
      return fetch("/api/whiteboard/pieces", { method: "POST", credentials: "include", body: form }).then((r) => handleResponse<PieceView>(r));
    },
    update: (id: string, patch: { title?: string | null; text?: string; archived?: boolean }) =>
      fetch(`/api/whiteboard/pieces/${id}`, json("PATCH", patch)).then((r) => handleResponse<PieceView>(r)),
    remove: (id: string) => fetch(`/api/whiteboard/pieces/${id}`, json("DELETE")).then((r) => handleResponse<{ ok: true }>(r)),
    fileUrl: (id: string) => `/api/whiteboard/pieces/${id}/file`,
  },
  runs: {
    list: (projectId: string, mine?: boolean) =>
      fetch(`/api/whiteboard/runs?${qs({ projectId, mine: mine ? "1" : undefined })}`, { credentials: "include" }).then((r) => handleResponse<RunView[]>(r)),
    start: (projectId: string, pieceIds: string[]) =>
      fetch("/api/whiteboard/runs", json("POST", { projectId, pieceIds })).then((r) => handleResponse<{ runId: string }>(r)),
    approveAll: (runId: string) =>
      fetch(`/api/whiteboard/runs/${runId}/approve-all`, json("POST")).then((r) => handleResponse<{ approved: ApproveResult[]; skipped: { candidateId: string; reason: string }[] }>(r)),
  },
  candidates: {
    update: (id: string, patch: { type?: string; title?: string; fields?: Record<string, unknown>; discard?: boolean; confirmNone?: boolean }) =>
      fetch(`/api/whiteboard/candidates/${id}`, json("PATCH", patch)).then((r) => handleResponse<{ ok: true }>(r)),
    approve: (id: string) => fetch(`/api/whiteboard/candidates/${id}/approve`, json("POST")).then((r) => handleResponse<ApproveResult>(r)),
  },
  evidence: (entityType: string, entityId: string) =>
    fetch(`/api/whiteboard/evidence?${qs({ entityType, entityId })}`, { credentials: "include" }).then((r) => handleResponse<EvidenceItem[]>(r)),
};

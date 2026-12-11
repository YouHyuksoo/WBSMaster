/**
 * @file src/hooks/useWhiteboard.ts
 * @description 화이트보드 조각 · 분류 실행 조회와 변경 훅입니다.
 * 초보자 가이드:
 * - useWhiteboardPieces(query): 조각 목록. useWhiteboardRuns(projectId, mine): 실행 묶음 + 후보.
 * - AI 분류 중(RUNNING)인 묶음이 있으면 3초마다 다시 읽는다.
 * - 변경(넣기 · 분류 · 승인 · 고치기 · 버림 · 보관 · 삭제)이 성공하면 두 목록을 함께 새로 읽는다 (조각 상태가 후보에 따라 바뀌므로).
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { whiteboardApi, type PieceQuery } from "@/lib/whiteboard/client";

export const whiteboardKeys = {
  all: ["whiteboard"] as const,
  pieces: (q: PieceQuery) => ["whiteboard", "pieces", q] as const,
  runs: (projectId: string, mine: boolean) => ["whiteboard", "runs", projectId, mine] as const,
};

export function useWhiteboardPieces(q: PieceQuery) {
  return useQuery({ queryKey: whiteboardKeys.pieces(q), queryFn: () => whiteboardApi.pieces.list(q), enabled: !!q.projectId });
}

export function useWhiteboardRuns(projectId: string, mine: boolean) {
  return useQuery({
    queryKey: whiteboardKeys.runs(projectId, mine),
    queryFn: () => whiteboardApi.runs.list(projectId, mine),
    enabled: !!projectId,
    refetchInterval: (query) => (query.state.data?.some((r) => r.status === "RUNNING") ? 3000 : false),
  });
}

/** 변경 함수 하나를 받아 성공하면 화이트보드 목록을 새로 읽는 뮤테이션 */
export function useWhiteboardAction<A, R>(fn: (arg: A) => Promise<R>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSettled: () => qc.invalidateQueries({ queryKey: whiteboardKeys.all }) });
}

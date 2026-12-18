/**
 * @file src/hooks/useWbs.ts
 * @description
 * WBS(Work Breakdown Structure) 관련 React Query hooks입니다.
 * 계층형 WBS 구조의 CRUD 작업을 지원합니다.
 *
 * 초보자 가이드:
 * 1. **useWbsItems**: WBS 항목 목록 조회 (트리 또는 평탄화)
 * 2. **useWbsItem**: 특정 WBS 항목 상세 조회
 * 3. **useCreateWbsItem**: WBS 항목 생성
 * 4. **useUpdateWbsItem**: WBS 항목 수정
 * 5. **useDeleteWbsItem**: WBS 항목 삭제
 * 6. **useMoveWbsItem**: 고른 상위 항목 아래로 이동
 *
 * @example
 * // 트리 구조로 WBS 목록 조회
 * const { data: wbsTree } = useWbsItems({ projectId: 'xxx' });
 *
 * // 평탄화된 목록 조회
 * const { data: wbsList } = useWbsItems({ projectId: 'xxx', flat: true });
 *
 * // WBS 항목 생성
 * const createWbs = useCreateWbsItem();
 * createWbs.mutate({
 *   name: '분석',
 *   projectId: 'xxx',
 *   level: 'LEVEL1'
 * });
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { progressKeys } from "@/hooks/useProgressReport";
import type { MoveTarget } from "@/lib/wbs/move-plan";
import { api, WbsItem, WbsLevel, WbsStats, WbsScheduleStats } from "@/lib/api";

/** WBS Query Keys */
export const wbsKeys = {
  all: ["wbs"] as const,
  lists: () => [...wbsKeys.all, "list"] as const,
  list: (params: { projectId: string; flat?: boolean; parentId?: string }) =>
    [...wbsKeys.lists(), params] as const,
  details: () => [...wbsKeys.all, "detail"] as const,
  detail: (id: string) => [...wbsKeys.details(), id] as const,
  stats: (params?: { projectId?: string }) => [...wbsKeys.all, "stats", params] as const,
};

/** WBS 목록 조회 파라미터 */
interface UseWbsItemsParams {
  projectId?: string;
  flat?: boolean;
  parentId?: string;
}

/**
 * WBS 항목 목록 조회 Hook
 * 기본적으로 트리 구조로 반환, flat: true면 평탄화된 목록
 */
export function useWbsItems(params?: UseWbsItemsParams) {
  return useQuery({
    queryKey: wbsKeys.list({
      projectId: params?.projectId || "",
      flat: params?.flat,
      parentId: params?.parentId,
    }),
    queryFn: () =>
      api.wbs.list({
        projectId: params?.projectId || "",
        flat: params?.flat ? "true" : undefined,
        parentId: params?.parentId,
      }),
    enabled: !!params?.projectId,
    staleTime: 1000 * 60 * 5, // 5분간 fresh 상태 유지
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    refetchOnReconnect: false,
  });
}

/**
 * 특정 WBS 항목 상세 조회 Hook
 */
export function useWbsItem(id: string) {
  return useQuery({
    queryKey: wbsKeys.detail(id),
    queryFn: () => api.wbs.get(id),
    enabled: !!id,
  });
}

/** WBS 항목 생성 데이터 */
interface CreateWbsItemData {
  name: string;
  description?: string;
  projectId: string;
  parentId?: string;
  level: WbsLevel;
  assigneeIds?: string[];
  startDate?: string;
  endDate?: string;
  weight?: number;
  deliverableName?: string; // 산출물명
  deliverableLink?: string; // 산출물 링크
}

/**
 * WBS 항목 생성 Hook
 */
export function useCreateWbsItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateWbsItemData) => api.wbs.create(data),
    onSuccess: (newItem) => {
      // 목록 캐시 무효화 (모든 형태)
      queryClient.invalidateQueries({ queryKey: wbsKeys.lists() });
      queryClient.invalidateQueries({ queryKey: progressKeys.all });

      // 부모 항목이 있으면 부모 상세 정보도 무효화
      if (newItem.parentId) {
        queryClient.invalidateQueries({ queryKey: wbsKeys.detail(newItem.parentId) });
      }
    },
  });
}

/** WBS 항목 수정 데이터 */
interface UpdateWbsItemData {
  id: string;
  name?: string;
  description?: string;
  status?: string;
  progress?: number;
  startDate?: string;
  endDate?: string;
  actualStartDate?: string; // 실제 시작일
  actualEndDate?: string;   // 실제 종료일
  weight?: number;
  assigneeIds?: string[];
  order?: number;
  deliverableName?: string; // 산출물명
  deliverableLink?: string; // 산출물 링크
}

/**
 * WBS 항목 수정 Hook
 */
export function useUpdateWbsItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...data }: UpdateWbsItemData) => api.wbs.update(id, data),
    onSuccess: (updatedItem) => {
      // 목록 캐시 무효화
      queryClient.invalidateQueries({ queryKey: wbsKeys.lists() });
      queryClient.invalidateQueries({ queryKey: progressKeys.all });

      // 수정된 항목 캐시 업데이트
      queryClient.setQueryData(wbsKeys.detail(updatedItem.id), updatedItem);

      // 부모 항목도 무효화 (진행률 재계산 때문)
      if (updatedItem.parentId) {
        queryClient.invalidateQueries({ queryKey: wbsKeys.detail(updatedItem.parentId) });
      }
    },
  });
}

/**
 * WBS 항목 삭제 Hook
 */
export function useDeleteWbsItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => api.wbs.delete(id),
    onSuccess: (result) => {
      // 목록 캐시 무효화
      queryClient.invalidateQueries({ queryKey: wbsKeys.lists() });
      queryClient.invalidateQueries({ queryKey: progressKeys.all });

      // 삭제된 항목 캐시 제거
      queryClient.removeQueries({ queryKey: wbsKeys.detail(result.deletedId) });
    },
  });
}

/**
 * WBS 항목 이동 Hook (고른 상위 항목 아래, 고른 자리로)
 * - 목록을 다시 읽을 때까지 기다린다 → 옮긴 뒤 새 위치를 펼치고 그 행으로 스크롤할 수 있다
 */
export function useMoveWbsItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...target }: { id: string } & MoveTarget) => api.wbs.move(id, target),
    onSuccess: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: wbsKeys.all }),
      queryClient.invalidateQueries({ queryKey: progressKeys.all }),
    ]),
  });
}

/**
 * WBS 단위업무 기반 담당자별 통계 조회 Hook
 * 대시보드 등에서 담당자별 진행률 표시에 사용
 */
export function useWbsStats(params?: { projectId?: string }) {
  return useQuery({
    queryKey: wbsKeys.stats(params),
    queryFn: () => api.wbs.stats(params),
    staleTime: 1000 * 60 * 5, // 5분간 캐시
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    refetchOnReconnect: false,
  });
}

/**
 * WBS 프로젝트 일정 통계 조회 Hook
 * 대시보드에서 총일수, 휴무, 작업일, 진행률/지연률/달성률 표시에 사용
 */
export function useWbsScheduleStats(params: { projectId?: string }) {
  return useQuery({
    queryKey: [...wbsKeys.all, "schedule-stats", params] as const,
    queryFn: () => api.wbs.scheduleStats({ projectId: params.projectId! }),
    enabled: !!params.projectId,
    staleTime: 1000 * 60 * 5, // 5분간 캐시
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    refetchOnReconnect: false,
  });
}

/**
 * 대시보드 상단 "프로젝트 한눈에" 집계 Hook (1분 캐시, 화면이 보일 때 2분마다 갱신)
 */
export function useProjectPulse(projectId: string | undefined) {
  return useQuery({
    queryKey: ["dashboard", "project-pulse", projectId] as const,
    queryFn: () => api.projectPulse(projectId!),
    enabled: !!projectId,
    staleTime: 60 * 1000,
    refetchInterval: 2 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

/**
 * @file src/hooks/useProgressReport.ts
 * @description
 * 고객 진행보고 React Query 훅 (보고서 · 확정 · 설정 · 영역 · 수기 실적 · 계획 기준 · 입력 현황 · 로고).
 *
 * 초보자 가이드:
 * 1. 저장하면 보고서 쿼리도 다시 불러온다 (설정을 바꾸면 미리보기가 바로 바뀌게)
 * 2. 로고는 FormData 라 api.ts 대신 fetch 로 보낸다
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { AreaInput, ProgressSettingsUpdate, RegenerationRequest } from "@/lib/progress-report/api-types";

export const progressKeys = {
  all: ["progressReport"] as const,
  report: (p: string, w?: number) => [...progressKeys.all, "report", p, w ?? "current"] as const,
  settings: (p: string) => [...progressKeys.all, "settings", p] as const,
  areas: (p: string) => [...progressKeys.all, "areas", p] as const,
  manual: (p: string) => [...progressKeys.all, "manual", p] as const,
  baseline: (p: string) => [...progressKeys.all, "baseline", p] as const,
  input: (p: string, w?: number) => [...progressKeys.all, "input", p, w ?? "current"] as const,
};

const on = (p: string | null | undefined) => ({ enabled: !!p });

export function useProgressRole(projectId: string | null | undefined) {
  return useQuery({ queryKey: [...progressKeys.all, "role", projectId ?? ""], queryFn: () => api.progressReport.role(projectId!), ...on(projectId) });
}
export function useProgressReportData(projectId: string | null | undefined, week?: number) {
  return useQuery({ queryKey: progressKeys.report(projectId ?? "", week), queryFn: () => api.progressReport.report(projectId!, week), staleTime: 0, refetchOnWindowFocus: true, retry: false, ...on(projectId) });
}
export function useProgressSettings(projectId: string | null | undefined, enabled = true) {
  return useQuery({ queryKey: progressKeys.settings(projectId ?? ""), queryFn: () => api.progressReport.settings(projectId!), enabled: !!projectId && enabled });
}
export function useProgressAreas(projectId: string | null | undefined) {
  return useQuery({ queryKey: progressKeys.areas(projectId ?? ""), queryFn: () => api.progressReport.areas(projectId!), ...on(projectId) });
}
export function useManualActuals(projectId: string | null | undefined, enabled = true) {
  return useQuery({ queryKey: progressKeys.manual(projectId ?? ""), queryFn: () => api.progressReport.manualActuals(projectId!), enabled: !!projectId && enabled });
}
export function useBaselineStatus(projectId: string | null | undefined, enabled = true) {
  return useQuery({ queryKey: progressKeys.baseline(projectId ?? ""), queryFn: () => api.progressReport.baseline(projectId!), staleTime: 0, refetchOnWindowFocus: true, enabled: !!projectId && enabled });
}
export function useInputStatus(projectId: string | null | undefined, week?: number, enabled = true) {
  return useQuery({ queryKey: progressKeys.input(projectId ?? "", week), queryFn: () => api.progressReport.inputStatus(projectId!, week), enabled: !!projectId && enabled });
}

/** 저장 뒤 진행보고 쿼리 전체를 다시 불러오는 mutation */
function useProgressMutation<V, R>(fn: (v: V) => Promise<R>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: progressKeys.all }) });
}

export const useConfirmReport = (projectId: string) => useProgressMutation((week: number) => api.progressReport.confirm(projectId, week));
export const useRegenerateReport = (projectId: string) => useProgressMutation((request: RegenerationRequest) => api.progressReport.regenerate(projectId, request));
export function useRegenerationPreview(projectId: string, request: RegenerationRequest) {
  return useQuery({
    queryKey: ["progressRegenerationPreview", projectId, request],
    queryFn: () => api.progressReport.regenerate(projectId, request),
    retry: false, refetchOnWindowFocus: false, gcTime: 0,
  });
}
export const useUnconfirmReport = (projectId: string) => useProgressMutation((week: number) => api.progressReport.unconfirm(projectId, week));
export const useSaveProgressSettings = (projectId: string) => useProgressMutation((data: ProgressSettingsUpdate) => api.progressReport.saveSettings(projectId, data));
export const useSeedAreas = (projectId: string) => useProgressMutation(() => api.progressReport.seedAreas(projectId));
export const useSaveAreas = (projectId: string) => useProgressMutation((areas: AreaInput[]) => api.progressReport.saveAreas(projectId, areas));
export const useSaveManualActuals = (projectId: string) => useProgressMutation((items: { weekNumber: number; cumulativeActual: number | null }[]) => api.progressReport.saveManualActuals(projectId, items));
export const useSaveBaseline = (projectId: string) => useProgressMutation((data: { reason?: string; decidedAt?: string; meetingMinuteId?: string }) => api.progressReport.saveBaseline(projectId, data));
export const useUploadProgressLogo = (projectId: string) => useProgressMutation(async (file: File) => {
  const fd = new FormData();
  fd.append("file", file);
  const res = await fetch(`/api/progress-report/logo?projectId=${projectId}`, { method: "POST", body: fd });
  const j = await res.json();
  if (!res.ok) throw new Error(j.error || "로고를 올릴 수 없습니다.");
  return j as { logoUrl: string };
});

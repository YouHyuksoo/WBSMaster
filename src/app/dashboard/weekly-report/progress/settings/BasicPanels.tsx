/**
 * @file src/app/dashboard/weekly-report/progress/settings/BasicPanels.tsx
 * @description
 * 보고서 제목 · 로고 패널.
 *
 * 초보자 가이드:
 * 1. 제목은 "사업명 / 고객사" 형식이면 슬라이드 제목이 "사업명 진행 현황 / 고객사" 가 된다
 * 2. 로고는 서버 업로드 폴더(UPLOAD_DIR)에 저장한다 — 공개 저장소에 고객 로고를 넣지 않으려고
 */

"use client";

import { useEffect, useState } from "react";
import { Button, useToast } from "@/components/ui";
import { useSaveProgressSettings, useUploadProgressLogo } from "@/hooks/useProgressReport";
import type { ProgressSettings } from "@/lib/progress-report/api-types";
import { INPUT, Panel } from "./ui";

export function TitlePanel({ projectId, settings, active }: { projectId: string; settings: ProgressSettings; active: boolean }) {
  const toast = useToast();
  const [title, setTitle] = useState(settings.title);
  useEffect(() => setTitle(settings.title), [settings.title]);
  const save = useSaveProgressSettings(projectId);
  const onSave = async () => {
    try { await save.mutateAsync({ title }); toast.success("보고서 제목을 저장했습니다."); }
    catch (e) { toast.error(e instanceof Error ? e.message : "저장할 수 없습니다."); }
  };
  return (
    <Panel id="title" title="보고서 제목" desc='모든 장 제목에 들어간다. 예: "MES 고도화 / 고객사명" → "MES 고도화 진행 현황 / 고객사명". 비우면 확정이 막힌다.' active={active}>
      <div className="flex gap-2">
        <input className={INPUT} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="사업명 / 고객사" />
        <Button variant="primary" size="sm" onClick={onSave} disabled={save.isPending}>저장</Button>
      </div>
    </Panel>
  );
}

export function LogoPanel({ projectId, settings, active }: { projectId: string; settings: ProgressSettings; active: boolean }) {
  const toast = useToast();
  const upload = useUploadProgressLogo(projectId);
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    try { await upload.mutateAsync(f); toast.success("로고를 올렸습니다."); }
    catch (e) { toast.error(e instanceof Error ? e.message : "로고를 올릴 수 없습니다."); }
  };
  return (
    <Panel id="logo" title="로고" desc="모든 장 왼쪽 아래에 들어가는 고객사 로고(jpg · png · webp · gif, 2MB 이하). 없으면 그 자리가 빈 채로 나간다." active={active}>
      <div className="flex items-center gap-4">
        {settings.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={settings.logoUrl} alt="현재 로고" className="h-8 rounded border border-border dark:border-border-dark bg-white px-2" />
        ) : (
          <span className="text-sm text-text-secondary">로고 없음</span>
        )}
        <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => onFile(e.target.files?.[0])} className="text-sm" disabled={upload.isPending} />
      </div>
    </Panel>
  );
}

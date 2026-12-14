/**
 * @file src/app/dashboard/weekly-report/progress/components/RegenerateReport.tsx
 * @description 주차별 확정본의 일정과 실적 변경을 확인한 뒤 재생성한다.
 * 초보자 가이드:
 * 1. 창을 열면 확정 실적을 유지하는 방식으로 변경 내용을 조회한다.
 * 2. 변경 사유는 계획 기준이 새로 생길 때만 입력한다.
 */
"use client";

import { useState } from "react";
import { Button, Input, Modal, useToast } from "@/components/ui";
import { useRegenerateReport, useRegenerationPreview } from "@/hooks/useProgressReport";
import type { RegenerationMode } from "@/lib/progress-report/api-types";

type Props = { projectId: string; week: number; confirmedAt: string };

export function RegenerateReport({ disabled, ...props }: Props & { disabled: boolean }) {
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  return (
    <>
      <Button variant="primary" size="sm" disabled={disabled} onClick={() => setOpenedAt(props.confirmedAt)}>재생성</Button>
      {openedAt && <RegenerationDialog {...props} confirmedAt={openedAt} close={() => setOpenedAt(null)} />}
    </>
  );
}

function RegenerationDialog({ projectId, week, confirmedAt, close }: Props & { close: () => void }) {
  const [mode, setMode] = useState<RegenerationMode>("schedule");
  const [reason, setReason] = useState("");
  const request = { week, confirmedAt, mode };
  const preview = useRegenerationPreview(projectId, request);
  const save = useRegenerateReport(projectId);
  const toast = useToast();
  const data = preview.data;
  const busy = save.isPending;
  const disabled = busy || preview.isFetching || preview.isError || !data || (!!data.newVersion && !reason.trim());

  function submit() {
    if (disabled || !data) return;
    save.mutate({ ...request, revision: data.revision, reason: reason.trim() }, {
      onSuccess: () => {
        toast.success(`${week}주차 보고서를 재생성했습니다.`);
        close();
      },
    });
  }

  return (
    <Modal isOpen title={`${week}주차 보고서 재생성`} size="md" onClose={() => { if (!busy) close(); }} showCloseButton={!busy}>
      <div className="space-y-4 text-sm text-text dark:text-white">
        <p>작업분류체계(WBS)의 일정을 반영해 보고 기준일의 계획률과 판정을 다시 계산합니다. 저장하면 고객 화면과 새로 받는 PPTX에 바로 적용됩니다.</p>
        <fieldset disabled={busy} className="space-y-2">
          <legend className="mb-2 font-semibold">반영 범위</legend>
          {(["schedule", "actuals"] as const).map(value => (
            <label key={value} className="flex cursor-pointer items-center gap-2">
              <input type="radio" name="regeneration" checked={mode === value} onChange={() => { save.reset(); setMode(value); }} />
              {value === "schedule" ? "일정만 반영하고 확정 실적 유지" : "일정과 현재 WBS 실적을 함께 반영"}
            </label>
          ))}
        </fieldset>
        <div aria-live="polite">
          {preview.isFetching ? <p>변경 내용을 확인하고 있습니다.</p> : preview.error ? (
            <p role="alert" className="text-error">{preview.error.message}</p>
          ) : data && (
            <div className="space-y-3">
              <div className="max-h-44 space-y-1 overflow-y-auto rounded-lg border border-border p-3 dark:border-border-dark">
                <p className="font-semibold">일정 변경 {data.dates.length}건</p>
                {data.dates.map((line, i) => <p key={i}>{line}</p>)}
                {mode === "actuals" && <>
                  <p className="pt-1 font-semibold">실적 변경 {data.actuals.length}건</p>
                  {data.actuals.map((line, i) => <p key={i}>{line}</p>)}
                </>}
              </div>
              {data.newVersion && (
                <Input label="계획 변경 사유" value={reason} onChange={e => setReason(e.target.value)} required
                  maxLength={500} disabled={busy} helperText={`프로젝트 계획 기준 v${data.newVersion}과 보고서 4장에 기록됩니다.`} />
              )}
            </div>
          )}
        </div>
        {save.error && <p role="alert" className="text-error">{save.error.message}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" disabled={busy} onClick={close}>취소</Button>
          <Button variant="primary" size="sm" disabled={disabled} onClick={submit}>{busy ? "재생성 중..." : "재생성"}</Button>
        </div>
      </div>
    </Modal>
  );
}

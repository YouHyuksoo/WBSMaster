/**
 * @file src/app/dashboard/weekly-report/progress/components/ProgressReportTab.tsx
 * @description
 * 고객 진행보고 탭 — 주차를 고르면 자동으로 모은 보고서 미리보기 · 채울 것 · 확정 · PPTX 받기.
 *
 * 초보자 가이드:
 * 1. 보고서 주차 = 실적이 쌓인 주(월~일), 보고일 = 그다음 월요일. 처음 열면 이번 주 월요일 보고분(지난 주차)이 보인다
 * 1-1. PM: 확정 · 확정 취소 (이번 주 · 지난주만 확정)
 * 2. 우리 회사 멤버: 초안 · 채울 것 보기
 * 3. 고객사: 확정된 주차만 보인다 (나머지는 "아직 확정되지 않은 주차입니다")
 * 4. "출처 보기"를 켜면 빈 칸을 눌러 넣는 화면으로 간다
 */

"use client";

import { useState } from "react";
import { Button, Icon, StatStrip, StatTile, useToast } from "@/components/ui";
import { useConfirmReport, useInputStatus, useProgressReportData, useUnconfirmReport } from "@/hooks/useProgressReport";
import type { ProgressRole } from "@/lib/progress-report/api-types";
import { reportDates } from "@/lib/progress-report/format";
import { CheckList } from "./CheckList";
import { ReportPreview } from "./ReportPreview";
import { RegenerateReport } from "./RegenerateReport";

export function ProgressReportTab({ projectId, role }: { projectId: string; role: ProgressRole }) {
  const toast = useToast();
  const [week, setWeek] = useState<number | undefined>(undefined);
  const [showSources, setShowSources] = useState(role !== "CUSTOMER");
  const { data, error, isLoading, isFetching } = useProgressReportData(projectId, week);
  const shown = week ?? data?.week;
  const input = useInputStatus(projectId, shown, role !== "CUSTOMER" && shown !== undefined);
  const confirm = useConfirmReport(projectId);
  const unconfirm = useUnconfirmReport(projectId);
  const checks = data?.checks ?? [];
  const blocks = checks.filter((c) => c.level === "BLOCK").length;
  const warns = checks.length - blocks;
  const cur = data?.currentWeek ?? null;
  const confirmable = role === "PM" && shown !== undefined && cur !== null && (shown === cur || shown === cur - 1);
  const submitted = input.data?.members.filter((m) => m.submitted).length ?? 0;
  // 주차를 바꾸는 동안에는 앞 주차 모델이 남아 있으니, 보이는 주차와 같을 때만 보고일을 적는다
  const rd = data?.model && data.week === shown ? reportDates(data.model.meta.weekRange.value) : null;

  const onConfirm = async () => {
    if (shown === undefined) return;
    try { await confirm.mutateAsync(shown); toast.success(`${shown}주차 보고서를 확정했습니다.`); }
    catch (e) { toast.error(e instanceof Error ? e.message : "확정할 수 없습니다."); }
  };
  const onUnconfirm = async () => {
    if (shown === undefined || !window.confirm(`${shown}주차 확정을 취소할까요? 다시 지금 데이터로 만든 초안이 됩니다.`)) return;
    try { await unconfirm.mutateAsync(shown); toast.success("확정을 취소했습니다."); }
    catch (e) { toast.error(e instanceof Error ? e.message : "확정을 취소할 수 없습니다."); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1">
          <Button variant="outline" size="sm" aria-label="이전 주차" disabled={!shown || shown <= 1} onClick={() => setWeek((shown ?? 1) - 1)}><Icon name="chevron_left" size="xs" /></Button>
          <span className="min-w-24 px-1 text-center text-sm font-semibold text-text dark:text-white" title={rd ? `실적 ${rd.resultRange} · 금주 계획 ${rd.planRange}` : undefined}>{shown ? `${shown}주차` : "-"}{rd ? ` · ${rd.reportDay} 보고` : ""}{shown && shown === cur ? " (진행 중)" : ""}</span>
          <Button variant="outline" size="sm" aria-label="다음 주차" disabled={!shown || (cur !== null && shown >= cur)} onClick={() => setWeek((shown ?? 0) + 1)}><Icon name="chevron_right" size="xs" /></Button>
        </div>
        {role !== "CUSTOMER" && (
          <label className="flex items-center gap-2 text-sm text-text-secondary">
            <input type="checkbox" checked={showSources} onChange={(e) => setShowSources(e.target.checked)} />출처 보기
          </label>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {data?.model && shown !== undefined && (
            <a href={`/api/progress-report/report/pptx?projectId=${projectId}&week=${shown}`} className="inline-flex items-center gap-1 rounded-lg border border-border dark:border-border-dark px-3 py-1.5 text-sm text-text dark:text-white hover:bg-surface dark:hover:bg-background-dark">
              <Icon name="download" size="xs" />PPTX 받기
            </a>
          )}
          {confirmable && data?.confirmed && data.week === shown && (
            <>
              <RegenerateReport key={`${projectId}-${shown}`} projectId={projectId} week={data.week} confirmedAt={data.confirmed.at} disabled={unconfirm.isPending} />
              <Button variant="outline" size="sm" onClick={onUnconfirm} disabled={unconfirm.isPending}>확정 취소</Button>
            </>
          )}
          {role === "PM" && !data?.confirmed && data?.model && (
            <Button variant="primary" size="sm" onClick={onConfirm} disabled={!confirmable || blocks > 0 || confirm.isPending} title={!confirmable ? "이번 주와 지난주만 확정할 수 있습니다" : blocks ? "확정 막음을 먼저 채워 주세요" : undefined}>
              {confirm.isPending ? "확정 중..." : "확정"}
            </Button>
          )}
        </div>
      </div>

      {data?.model && (
        <StatStrip>
          <StatTile icon={data.confirmed ? "verified" : "edit_note"} tone={data.confirmed ? "text-success" : "text-text-secondary"} label="상태" value={data.confirmed ? `확정 ${new Date(data.confirmed.at).toLocaleDateString("ko-KR")}${data.confirmed.by ? ` · ${data.confirmed.by}` : ""}` : "초안"} />
          {role !== "CUSTOMER" && !data.confirmed && <StatTile icon="block" tone="text-error" label="확정 막음" value={blocks} valueTone={blocks ? "text-error" : undefined} />}
          {role !== "CUSTOMER" && !data.confirmed && <StatTile icon="warning" tone="text-warning" label="경고" value={warns} />}
          {role !== "CUSTOMER" && input.data && <StatTile icon="group" label="주간보고 제출" value={`${submitted}/${input.data.members.length}`} title={input.data.members.filter((m) => !m.submitted).map((m) => m.name).join(", ") || "모두 제출"} />}
        </StatStrip>
      )}

      {error ? (
        <p className="rounded-lg bg-error/10 p-4 text-sm text-error">{error instanceof Error ? error.message : "보고서를 불러오지 못했습니다."}</p>
      ) : isLoading || !data?.model ? (
        <p className="text-sm text-text-secondary">보고서를 모으는 중...</p>
      ) : (
        <>
          {role !== "CUSTOMER" && <CheckList checks={checks} />}
          <div className={isFetching ? "opacity-60 transition-opacity" : ""}>
            <ReportPreview model={data.model} showSources={showSources && role !== "CUSTOMER"} />
          </div>
        </>
      )}
    </div>
  );
}

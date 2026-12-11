/**
 * @file src/app/dashboard/whiteboard/components/CandidatePanel.tsx
 * @description 화이트보드 오른쪽: 분류 실행 묶음별 후보 목록.
 * 초보자 가이드:
 * - 묶음 머리줄 = 분류를 돌린 사람 · 시각 · 조각 수. [전체 승인]은 그 묶음 안의 처리 안 된 후보만 등록한다
 *   (남이 검토하지 않은 다른 묶음은 건드리지 않음).
 * - "내가 돌린 분류만" 으로 내 묶음만 볼 수 있다. 처리가 끝난 후보는 흐리게 남는다.
 */
"use client";

import { useState } from "react";
import { Icon } from "@/components/ui";
import { CandidateCard, type CandidateHandlers } from "./CandidateCard";
import { fmtTime, type RunView } from "../types";

interface Props extends CandidateHandlers {
  runs: RunView[];
  mine: boolean;
  onToggleMine: (v: boolean) => void;
  onApproveAll: (runId: string) => void;
  busyIds: string[];
}

export function CandidatePanel({ runs, mine, onToggleMine, onApproveAll, busyIds, ...h }: Props) {
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [showDone, setShowDone] = useState(false);
  const toggle = (id: string) => setCollapsed((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));

  return (
    <section aria-label="분류 후보" className="flex min-w-0 flex-col gap-3">
      <div className="flex items-center gap-2 text-sm font-semibold text-text dark:text-white">
        <Icon name="fact_check" size="xs" className="text-primary" /> 분류 후보
        <span className="flex-1" />
        <label className="flex items-center gap-1 text-xs font-normal text-text-secondary"><input type="checkbox" checked={mine} onChange={(e) => onToggleMine(e.target.checked)} />내가 돌린 분류만</label>
        <label className="flex items-center gap-1 text-xs font-normal text-text-secondary"><input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} />처리 끝난 후보도</label>
      </div>
      {runs.length === 0 && <p className="p-6 text-center text-sm text-text-secondary">아직 분류한 묶음이 없습니다. 왼쪽에서 조각을 골라 [AI 분류]를 누르세요.</p>}
      {runs.map((r) => {
        const pending = r.candidates.filter((c) => c.status === "PENDING" || c.status === "APPROVING");
        const shown = showDone ? r.candidates : pending;
        const approvable = pending.filter((c) => c.status === "PENDING" && c.type !== "NONE").length;
        const heading = `${r.requestedByName ?? "?"} · ${fmtTime(r.startedAt)} 분류 · 조각 ${r.pieceIds.length}개`;
        if (!showDone && r.status === "DONE" && pending.length === 0) return null;
        return (
          <div key={r.id} role="region" aria-label={heading} className="rounded-xl border border-border dark:border-border-dark bg-surface/50 dark:bg-background-dark/50 p-2">
            <div className="flex items-center gap-2 px-1 pb-2">
              <button type="button" onClick={() => toggle(r.id)} className="text-text-secondary" aria-label="묶음 접기">
                <Icon name={collapsed.includes(r.id) ? "chevron_right" : "expand_more"} size="xs" />
              </button>
              <span className="min-w-0 flex-1 truncate text-xs font-medium text-text dark:text-white">{heading}</span>
              {r.status === "RUNNING" && <span className="text-xs text-amber-700 dark:text-amber-300">AI 분류 중…</span>}
              {r.status === "ERROR" && <span className="text-xs text-red-600 dark:text-red-400" title={r.error ?? ""}>실패</span>}
              {approvable > 0 && (
                <button type="button" onClick={() => onApproveAll(r.id)} disabled={busyIds.includes(r.id)}
                  className="rounded-md border border-primary px-2 py-1 text-xs text-primary hover:bg-primary/10 disabled:opacity-40">
                  전체 승인 ({approvable})
                </button>
              )}
            </div>
            {!collapsed.includes(r.id) && (
              <div className="flex flex-col gap-2">
                {r.status === "ERROR" && <p className="px-1 text-xs text-red-600 dark:text-red-400">{r.error}</p>}
                {r.status === "DONE" && r.candidates.length === 0 && <p className="px-1 text-xs text-text-secondary">나온 후보가 없습니다.</p>}
                {shown.map((c) => <CandidateCard key={c.id} c={c} busy={busyIds.includes(c.id) || busyIds.includes(r.id)} {...h} />)}
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}

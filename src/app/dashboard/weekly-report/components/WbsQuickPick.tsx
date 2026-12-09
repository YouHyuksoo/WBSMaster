/**
 * @file src/app/dashboard/weekly-report/components/WbsQuickPick.tsx
 * @description
 * 주간보고 항목 모달에서 "내 이번 주 WBS 작업"을 골라 업무 내용 · WBS 연결 · 진행률을 한 번에 채운다 (고객 진행보고 근거 입력을 줄이는 장치).
 *
 * 초보자 가이드:
 * 1. 후보: 내가 담당인 말단 WBS 중 그 주와 기간이 겹치고 완료 전인 것 (pickableWbs)
 * 2. 고르면 onPick 으로 WBS 정보를 넘긴다. 연결 해제도 여기서 한다
 * 3. 후보가 없으면 안내만 보인다
 */

"use client";

import React, { useMemo } from "react";
import { useWbsItems } from "@/hooks";
import { pickableWbs, type PickableWbs } from "@/lib/progress-report/pick";

export interface WbsPickContext {
  projectId: string;
  userId: string;
  weekStart: string;
  weekEnd: string;
}

interface WbsQuickPickProps extends WbsPickContext {
  /** 지금 연결된 WBS id */
  value: string | null;
  onPick: (w: PickableWbs | null) => void;
}

export function WbsQuickPick({ projectId, userId, weekStart, weekEnd, value, onPick }: WbsQuickPickProps) {
  const { data: items = [] } = useWbsItems({ projectId, flat: true });
  const options = useMemo(() => pickableWbs(items, userId, weekStart, weekEnd), [items, userId, weekStart, weekEnd]);
  const linked = items.find((w) => w.id === value);

  return (
    <div>
      <label htmlFor="wbsQuickPick" className="block text-sm font-medium text-foreground mb-1">
        WBS 작업 연결 <span className="text-muted-foreground font-normal">(고객 진행보고 근거)</span>
      </label>
      <select
        id="wbsQuickPick"
        value={value ?? ""}
        onChange={(e) => onPick(options.find((o) => o.id === e.target.value) ?? (e.target.value === "" ? null : (linked ? { id: linked.id, code: linked.code, name: linked.name, progress: linked.progress } : null)))}
        className="w-full px-3 py-2 rounded-lg border border-border bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
      >
        <option value="">연결 안 함</option>
        {linked && !options.some((o) => o.id === linked.id) && <option value={linked.id}>{linked.code} {linked.name} (현재 연결)</option>}
        {options.map((o) => (
          <option key={o.id} value={o.id}>{o.code} {o.name} · 지금 {o.progress}%</option>
        ))}
      </select>
      {options.length === 0 && !linked && <p className="mt-1 text-xs text-muted-foreground">이번 주에 걸친 내 담당 WBS 작업이 없습니다.</p>}
    </div>
  );
}

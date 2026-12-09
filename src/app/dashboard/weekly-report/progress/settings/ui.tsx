/**
 * @file src/app/dashboard/weekly-report/progress/settings/ui.tsx
 * @description
 * 진행보고 설정 패널 공용 부품 — 패널 카드 · 입력 스타일 · WBS 여러 개 고르기.
 *
 * 초보자 가이드:
 * 1. 패널 id 는 panel-<키> (채울 것 바로가기 ?panel=키 로 스크롤 · 강조)
 * 2. WbsPicker: 검색 + 체크 목록, 고른 것은 위에 칩으로 보인다
 */

"use client";

import type { ReactNode } from "react";

export const INPUT = "w-full px-3 py-2 rounded-lg bg-surface dark:bg-background-dark border border-border dark:border-border-dark text-text dark:text-white text-sm";

export function Panel({ id, title, desc, active, children }: { id: string; title: string; desc: string; active: boolean; children: ReactNode }) {
  return (
    <section id={`panel-${id}`} className={`rounded-lg border bg-background-white dark:bg-surface-dark p-4 space-y-3 ${active ? "border-primary ring-2 ring-primary/30" : "border-border dark:border-border-dark"}`}>
      <div>
        <h3 className="text-sm font-semibold text-text dark:text-white">{title}</h3>
        <p className="text-xs text-text-secondary mt-0.5">{desc}</p>
      </div>
      {children}
    </section>
  );
}

export { WbsMultiPicker as WbsPicker } from "@/components/common/WbsMultiPicker";

/** 날짜 문자열(ISO) → YYYY-MM-DD (KST) */
export function dayOf(v?: string | null): string {
  if (!v) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date(v));
}

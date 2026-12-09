/**
 * @file src/app/dashboard/weekly-report/components/WeeklyReportTabs.tsx
 * @description
 * 주간 업무보고 화면 탭 — 주간 업무보고 · 고객 진행보고 · 진행보고 설정. 주소 ?tab= 으로 유지한다.
 *
 * 초보자 가이드:
 * 1. 채울 것 바로가기가 ?tab=settings&panel=키 로 들어온다
 * 2. 고객사에게는 진행보고 설정 탭을 숨긴다 (서버도 막는다)
 * 3. 모양은 TO-BE 화면 탭(role="tablist")과 같다
 */

"use client";

import { Icon } from "@/components/ui";

export type WeeklyTab = "report" | "progress" | "settings";

const TABS: { key: WeeklyTab; label: string; icon: string }[] = [
  { key: "report", label: "주간 업무보고", icon: "edit_note" },
  { key: "progress", label: "고객 진행보고", icon: "slideshow" },
  { key: "settings", label: "진행보고 설정", icon: "tune" },
];

export function WeeklyReportTabs({ tab, onChange, showSettings }: { tab: WeeklyTab; onChange: (t: WeeklyTab) => void; showSettings: boolean }) {
  return (
    <div role="tablist" aria-label="주간 업무보고 보기" className="flex items-center gap-1 p-1 bg-surface dark:bg-background-dark rounded-lg w-fit mb-4">
      {TABS.filter((t) => showSettings || t.key !== "settings").map((t) => (
        <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => onChange(t.key)}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${tab === t.key ? "bg-background-white dark:bg-surface-dark text-primary shadow-sm" : "text-text-secondary hover:text-text dark:hover:text-white"}`}>
          <Icon name={t.icon} size="xs" />
          <span>{t.label}</span>
        </button>
      ))}
    </div>
  );
}

/**
 * @file src/app/dashboard/weekly-report/progress/components/CheckList.tsx
 * @description
 * 채울 것 목록 — 보고서를 만들 때 출처가 비었거나 이상한 값. 확정 막음(BLOCK)이 위, 경고(WARN)가 아래.
 *
 * 초보자 가이드:
 * 1. 줄을 누르면 그 값을 넣는 화면(설정 패널 · 이슈 · 협의 · 주간보고)으로 간다
 * 2. 확정 막음이 하나라도 있으면 확정 버튼이 막힌다 (서버도 409)
 */

"use client";

import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui";
import type { Check } from "@/lib/progress-report/types";

export function CheckList({ checks }: { checks: Check[] }) {
  const router = useRouter();
  if (!checks.length) return null;
  const sorted = [...checks].sort((a, b) => (a.level === b.level ? 0 : a.level === "BLOCK" ? -1 : 1));
  return (
    <div className="rounded-lg border border-border dark:border-border-dark bg-background-white dark:bg-surface-dark">
      <div className="px-4 py-2 border-b border-border dark:border-border-dark text-sm font-semibold text-text dark:text-white">채울 것</div>
      <ul className="divide-y divide-border dark:divide-border-dark">
        {sorted.map((c, i) => (
          <li key={i}>
            <button type="button" onClick={() => router.push(c.href)} className="w-full flex items-center gap-3 px-4 py-2 text-left text-sm hover:bg-surface dark:hover:bg-background-dark">
              <span className={`shrink-0 rounded px-1.5 py-0.5 text-xs font-semibold ${c.level === "BLOCK" ? "bg-red-500/10 text-red-600 dark:text-red-400" : "bg-amber-500/10 text-amber-600 dark:text-amber-400"}`}>
                {c.level === "BLOCK" ? "확정 막음" : "경고"}
              </span>
              <span className="flex-1 text-text dark:text-white">{c.message}</span>
              <span className="flex items-center gap-1 text-xs text-primary">넣으러 가기<Icon name="arrow_forward" size="xs" /></span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

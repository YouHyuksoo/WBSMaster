/**
 * @file src/components/common/WbsMultiPicker.tsx
 * @description
 * WBS 작업 여러 개 고르기 — 검색해서 체크, 고른 것은 칩으로 보이고 누르면 빠진다.
 *
 * 초보자 가이드:
 * 1. 진행보고 설정(단계 · 마일스톤)과 이슈(막힌 작업) · 협의(관련 작업) 입력이 같이 쓴다
 * 2. filter 로 후보를 좁힌다 (예: 말단 작업만)
 */

"use client";

import { useMemo, useState } from "react";
import type { WbsItem } from "@/lib/api";

const INPUT = "w-full px-3 py-2 rounded-lg bg-surface dark:bg-background-dark border border-border dark:border-border-dark text-text dark:text-white text-sm";

export function WbsMultiPicker({ items, value, onChange, filter, placeholder = "WBS 코드 · 이름 검색" }: {
  items: WbsItem[]; value: string[]; onChange: (ids: string[]) => void; filter?: (w: WbsItem) => boolean; placeholder?: string;
}) {
  const [q, setQ] = useState("");
  const list = useMemo(() => items
    .filter((w) => (filter ? filter(w) : true))
    .filter((w) => !q || `${w.code} ${w.name}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true })), [items, filter, q]);
  const picked = items.filter((w) => value.includes(w.id));
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  return (
    <div className="space-y-2">
      {picked.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {picked.map((w) => (
            <button key={w.id} type="button" onClick={() => toggle(w.id)} className="rounded bg-primary/10 px-2 py-0.5 text-xs text-primary" title="눌러서 빼기">
              {w.code} {w.name} ×
            </button>
          ))}
        </div>
      )}
      <input className={INPUT} value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} />
      {q && (
        <ul className="max-h-48 overflow-auto rounded-lg border border-border dark:border-border-dark text-sm">
          {list.slice(0, 50).map((w) => (
            <li key={w.id}>
              <label className="flex items-center gap-2 px-3 py-1 hover:bg-surface dark:hover:bg-background-dark">
                <input type="checkbox" checked={value.includes(w.id)} onChange={() => toggle(w.id)} />
                <span className="tabular-nums text-text-secondary">{w.code}</span>
                <span className="text-text dark:text-white">{w.name}</span>
              </label>
            </li>
          ))}
          {list.length === 0 && <li className="px-3 py-2 text-text-secondary">검색 결과가 없습니다.</li>}
        </ul>
      )}
    </div>
  );
}


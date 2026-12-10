/**
 * @file src/app/dashboard/to-be/components/ToBeFilterBar.tsx
 * @description TO-BE 총괄표 위 필터 줄: 대분류 · 중분류 · 업무명 · 변화 유형.
 *
 * 초보자 가이드:
 * 1. 대분류 · 변화 유형은 목록에 있는 값만 고를 수 있다 (고르면 0건이 되는 값은 안 보인다)
 * 2. 중분류는 대분류를 고르면 그 안의 중분류만 보인다. 대분류를 바꿔 고른 중분류가 없어지면 중분류는 전체로 돌아간다
 * 3. 업무명은 글자가 들어 있으면 맞다 (대소문자 무시)
 * 4. 거르는 계산은 filterToBe (화면 밖에서도 검사할 수 있게 순수 함수)
 */
"use client";

import { Button, Input } from "@/components/ui";
import { CHANGE_TYPE_CONFIG, MAJOR_CATEGORY_OPTIONS, type ToBeItem } from "../types";

export interface ToBeFilter {
  major: string;
  middle: string;
  task: string;
  change: string;
}

export const EMPTY_TO_BE_FILTER: ToBeFilter = { major: "", middle: "", task: "", change: "" };

export function filterToBe(items: ToBeItem[], f: ToBeFilter): ToBeItem[] {
  const q = f.task.trim().toLowerCase();
  return items.filter((i) =>
    (!f.major || i.majorCategory === f.major) &&
    (!f.middle || i.middleCategory === f.middle) &&
    (!q || i.taskName.toLowerCase().includes(q)) &&
    (!f.change || i.changeType === f.change));
}

/** 대분류 안의 중분류 목록 (가나다순) */
export function middleOptions(items: ToBeItem[], major: string): string[] {
  return [...new Set(items.filter((i) => !major || i.majorCategory === major).map((i) => i.middleCategory).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ko"));
}

const SELECT = "px-3 py-2 rounded-lg bg-surface dark:bg-surface-dark border border-border dark:border-border-dark text-sm text-text dark:text-white";

export function ToBeFilterBar({ items, value, onChange, shown }: { items: ToBeItem[]; value: ToBeFilter; onChange: (f: ToBeFilter) => void; shown: number }) {
  const majors = MAJOR_CATEGORY_OPTIONS.filter((o) => items.some((i) => i.majorCategory === o.value));
  const middles = middleOptions(items, value.major);
  const changes = (Object.keys(CHANGE_TYPE_CONFIG) as ToBeItem["changeType"][]).filter((k) => items.some((i) => i.changeType === k));
  const active = value.major || value.middle || value.task || value.change;
  const setMajor = (major: string) => onChange({ ...value, major, middle: middleOptions(items, major).includes(value.middle) ? value.middle : "" });
  return (
    <div className="flex flex-wrap items-center gap-3">
      <select aria-label="대분류" className={SELECT} value={value.major} onChange={(e) => setMajor(e.target.value)}>
        <option value="">전체 대분류</option>
        {majors.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <select aria-label="중분류" className={SELECT} value={value.middle} onChange={(e) => onChange({ ...value, middle: e.target.value })}>
        <option value="">전체 중분류</option>
        {middles.map((m) => <option key={m} value={m}>{m}</option>)}
      </select>
      <div className="w-64">
        <Input leftIcon="search" placeholder="업무명 검색" aria-label="업무명" value={value.task} onChange={(e) => onChange({ ...value, task: e.target.value })} />
      </div>
      <select aria-label="변화 유형" className={SELECT} value={value.change} onChange={(e) => onChange({ ...value, change: e.target.value })}>
        <option value="">전체 변화 유형</option>
        {changes.map((k) => <option key={k} value={k}>{CHANGE_TYPE_CONFIG[k].label}</option>)}
      </select>
      {active && <Button variant="ghost" size="sm" leftIcon="filter_alt_off" onClick={() => onChange(EMPTY_TO_BE_FILTER)}>필터 지우기</Button>}
      <span className="text-sm text-text-secondary tabular-nums">{shown} / {items.length}건</span>
    </div>
  );
}

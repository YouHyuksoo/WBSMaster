/**
 * @file src/lib/progress-report/gantt-geom.ts
 * @description
 * 1장 간트 위치 계산 (미리보기 · PPTX 공용). 날짜 → 가로 위치(px), 월 머리, 주차 칸.
 *
 * 초보자 가이드:
 * 1. 가로 폭(기본 820px)이 프로젝트 첫 주 월요일 ~ 전체 종료일
 * 2. 전체 행(isTotal)의 시작 · 종료가 없으면 null
 * 3. 단기 프로젝트 단계 띠는 stageBands 로 고르고, 띠 안 글자는 bandLabel 로 정한다 (미리보기 · PPTX 가 같은 띠를 그리게)
 * 4. 마일스톤 이름은 milestoneLanes 로 줄을 나눠 엇갈리게 놓는다 (회귀: 12/28 · 1/4 처럼 가까운 이름이 겹쳤다)
 */

import type { ReportModel } from "./model";
import { addDays, dayDiff } from "./dates";
import { firstMonday } from "./util";

export interface GanttGeom {
  px: (d: string) => number;
  span: (a: string, b: string) => number;
  weekW: number;
  nWeeks: number;
  months: { label: string; left: number; width: number }[];
}

export function ganttGeom(model: ReportModel, W = 820): GanttGeom | null {
  const total = model.slide1.gantt.find((g) => g.isTotal);
  const s = total?.start.value, e = total?.end.value;
  if (!s || !e) return null;
  const fm = firstMonday(s);
  const days = dayDiff(fm, e) + 1;
  const px = (d: string) => (Math.max(0, Math.min(days, dayDiff(fm, d))) / days) * W;
  const span = (a: string, b: string) => Math.max(2, px(addDays(b, 1)) - px(a));
  const months: GanttGeom["months"] = [];
  for (let d = fm; dayDiff(d, e) >= 0; ) {
    const [y, m] = d.split("-").map(Number);
    const next = `${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, "0")}-01`;
    const end = dayDiff(next, e) >= 0 ? addDays(next, -1) : e;
    months.push({ label: m === 1 ? `${y}.01` : `${String(m).padStart(2, "0")}월`, left: px(d), width: span(d, end) });
    d = next;
  }
  return { px, span, weekW: W / (days / 7), nWeeks: Math.ceil(days / 7), months };
}

/** 간트에 그릴 단기 프로젝트 단계: 시작 · 종료일이 둘 다 있는 것만 (옛 확정본에는 칸이 없어 빈 목록) */
export function stageBands(model: ReportModel): { key: string; name: string; start: string; end: string }[] {
  return (model.slide1.sprintStages ?? []).flatMap((st) => (st.start.value && st.end.value ? [{ key: st.key, name: st.name.value ?? "-", start: st.start.value, end: st.end.value }] : []));
}

/** 띠 안 글자: 이름 + 기간이 폭에 들어가면 둘 다, 좁으면 이름만 (기간 글자가 중간에 잘려 보이지 않게) */
export function bandLabel(name: string, range: string, width: number, pad = 10): string {
  const full = `${name} ${range}`;
  return labelWidth(full) + pad <= width ? full : name;
}

/** 이름 글자 폭 어림 (px): 한글 · 한자는 글자 크기만큼, 나머지는 0.6배 */
export function labelWidth(text: string, fontPx = 10): number {
  let w = 0;
  for (const ch of text) w += /[\u1100-\u11ff\u3000-\u9fff\uac00-\ud7af\uff00-\uffef]/.test(ch) ? fontPx : fontPx * 0.6;
  return Math.ceil(w);
}

/**
 * 가운데 정렬된 이름들이 겹치지 않게 줄(0, 1, 2 …)을 정한다. 입력 순서대로 줄 번호를 돌려준다.
 * 왼쪽부터 놓으며 앞 이름 끝과 gap 이상 떨어진 가장 위 줄에 넣고, 빈 줄이 없으면 가장 먼저 끝나는 줄에 넣는다.
 */
export function milestoneLanes(items: { x: number; w: number }[], maxLanes = 3, gap = 6): number[] {
  const order = items.map((it, k) => ({ ...it, k })).sort((a, b) => a.x - b.x);
  const ends: number[] = [];
  const lane: number[] = new Array(items.length).fill(0);
  for (const it of order) {
    const left = it.x - it.w / 2, right = it.x + it.w / 2;
    let l = ends.findIndex((e) => e + gap <= left);
    if (l < 0) l = ends.length < maxLanes ? ends.length : ends.indexOf(Math.min(...ends));
    ends[l] = right;
    lane[it.k] = l;
  }
  return lane;
}

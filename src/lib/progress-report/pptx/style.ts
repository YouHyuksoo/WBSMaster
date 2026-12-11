/**
 * @file src/lib/progress-report/pptx/style.ts
 * @description
 * PPTX 고객 브랜드 양식 값 — 크기 환산 · 색 · 글꼴 · 표 칸 모양.
 *
 * 초보자 가이드:
 * 1. 슬라이드는 16:9 (13.333 × 7.5 인치) = 미리보기 1280 × 720px. px ÷ 96 = 인치, 글자 px × 0.75 = pt
 * 2. 표 머리 검정 바탕 흰 글씨, 격자 #BFBFBF, 보고 주차 #E4ECFF 굵게
 * 3. 값이 없으면 "-"
 */

import type PptxGenJS from "pptxgenjs";
import type { Cell, Verdict } from "../types";
import { VERDICT_LABEL } from "../format";

export const FONT = "Pretendard";
export const C = { black: "000000", grid: "BFBFBF", cur: "E4ECFF", tot: "F2F2F2", red: "FF0000", title: "E00000", plan: "0070C0", actual: "FF0000", rate: "55B669", warn: "ED7D31", gray: "7F7F7F", dark: "404040", light: "EDEDED", stage: "C00000", stage2: "7F0000" };
export const VERDICT_COLOR: Record<Verdict, string> = { OK: "55B669", RISK: "ED7D31", LATE: "FF0000" };

/** px → 인치 */
export const i = (px: number) => px / 96;
/** 글자 px → pt */
export const pt = (px: number) => Math.round(px * 0.75 * 10) / 10;

/** Cell → 표시 글자 ("-" 대체) */
export function t<T>(c: Cell<T> | undefined, f?: (v: T) => string): string {
  if (!c || c.value === null || c.value === undefined || (c.value as unknown) === "") return "-";
  return f ? f(c.value as T) : String(c.value);
}

type TableCell = PptxGenJS.TableCell;
type CellOpts = NonNullable<TableCell["options"]>;
const BORDER = { type: "solid" as const, pt: 0.75, color: C.grid };

export const th = (text: string, o: CellOpts = {}): TableCell => ({ text, options: { bold: true, color: "FFFFFF", fill: { color: C.black }, align: "center", valign: "middle", border: [BORDER, BORDER, BORDER, BORDER], fontFace: FONT, fontSize: pt(12), ...o } });
export const td = (text: string, o: CellOpts = {}): TableCell => ({ text, options: { color: C.black, align: "center", valign: "middle", border: [BORDER, BORDER, BORDER, BORDER], fontFace: FONT, fontSize: pt(12), ...o } });
export const tdL = (text: string, o: CellOpts = {}) => td(text, { align: "left", ...o });
export const tdCur = (text: string, o: CellOpts = {}) => td(text, { fill: { color: C.cur }, bold: true, ...o });
export const tdVerdict = (c: Cell<Verdict>, o: CellOpts = {}) => (c.value ? td(VERDICT_LABEL[c.value], { color: VERDICT_COLOR[c.value], bold: true, ...o }) : td("-", o));

export const TABLE_OPTS = { fontFace: FONT, fontSize: pt(12), margin: 0.04, autoPage: false } as const;

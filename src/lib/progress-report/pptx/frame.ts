/**
 * @file src/lib/progress-report/pptx/frame.ts
 * @description
 * PPTX 슬라이드 틀 — 빨간 세로선 제목 · 주차 · 보고일 · 로고 · 쪽 번호 · 소제목(+).
 *
 * 초보자 가이드:
 * 1. 미리보기 slide-kit 의 Slide · Sub 와 같은 위치
 * 2. 로고는 받은 이미지 바이트를 그대로 넣는다 (없으면 생략)
 */

import type PptxGenJS from "pptxgenjs";
import type { ReportModel } from "../model";
import { reportDates, slideTitle } from "../format";
import { C, FONT, i, pt, t } from "./style";

export interface Deck { pptx: PptxGenJS; model: ReportModel; logo: { data: string } | null; page: number }

export function newSlide(d: Deck, section: string): PptxGenJS.Slide {
  const s = d.pptx.addSlide();
  const { meta } = d.model;
  s.addShape(d.pptx.ShapeType.rect, { x: i(40), y: i(26), w: i(3), h: i(32), fill: { color: C.title }, line: { color: C.title, width: 0 } });
  s.addText(slideTitle(t(meta.title), section), { x: i(52), y: i(20), w: i(1000), h: i(44), fontFace: FONT, fontSize: pt(32), bold: true, color: C.black, margin: 0 });
  const rd = reportDates(meta.weekRange.value);
  s.addText(`${t(meta.isoWeek)} · ${t(meta.week, (w) => `${w}주차`)}${rd ? ` · ${rd.reportDay} 보고` : ""}`, { x: i(840), y: i(36), w: i(400), h: i(20), fontFace: FONT, fontSize: pt(13), bold: true, color: "333333", align: "right", margin: 0 });
  // 로고 가로세로 비율을 몰라도 120×18px 상자 안에 맞춘다
  if (d.logo) s.addImage({ data: d.logo.data, x: i(40), y: i(720 - 16 - 18), w: i(120), h: i(18), sizing: { type: "contain", w: i(120), h: i(18) } });
  d.page += 1;
  s.addText(String(d.page), { x: 0, y: i(720 - 34), w: i(1280), h: i(16), fontFace: FONT, fontSize: pt(12), color: "333333", align: "center", margin: 0 });
  return s;
}

export function sub(d: Deck, s: PptxGenJS.Slide, x: number, y: number, w: number, text: string, note?: string) {
  s.addText([
    { text: "+ ", options: { bold: true, fontSize: pt(18) } },
    { text, options: { bold: true, fontSize: pt(16) } },
    ...(note ? [{ text: `  ${note}`, options: { fontSize: pt(11), color: "333333" } }] : []),
  ], { x: i(x), y: i(y), w: i(w), h: i(24), fontFace: FONT, color: C.black, margin: 0, valign: "bottom" });
  s.addShape(d.pptx.ShapeType.line, { x: i(x), y: i(y + 26), w: i(w), h: 0, line: { color: C.black, width: 0.75 } });
}

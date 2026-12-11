/**
 * @file src/lib/progress-report/pptx/gantt.ts
 * @description
 * PPTX 1장 간트 — 미리보기 GanttChart 와 같은 배치를 도형으로 그린다.
 *
 * 초보자 가이드:
 * 1. 위치 계산은 gantt-geom (미리보기와 같은 함수)
 * 2. 계획 막대 = 파란 테두리, 실적 = 빨간 막대(진척 % 길이), 단기 프로젝트 = 빨간 테두리 + D-day
 * 3. 오른쪽 계획 · 실적 · 판정 열은 글자
 * 4. 마일스톤 이름은 미리보기와 같은 milestoneLanes 로 줄을 나눠 엇갈리게 놓는다
 * 5. 단기 프로젝트 단계 띠는 미리보기와 같은 stageBands · bandLabel 로 그린다 (날짜 있는 단계가 없으면 줄을 만들지 않는다)
 */

import type PptxGenJS from "pptxgenjs";
import { bandLabel, ganttGeom, labelWidth, milestoneLanes, stageBands } from "../gantt-geom";
import { fmtMd, fmtPct, VERDICT_LABEL } from "../format";
import type { Deck } from "./frame";
import { C, FONT, VERDICT_COLOR, i, pt, t } from "./style";

const LX = 40, AX = 230, W = 820, CX = 1050;

export function drawGantt(d: Deck, s: PptxGenJS.Slide, top: number): number {
  const { slide1, meta } = d.model;
  const g = ganttGeom(d.model, W);
  const R = d.pptx.ShapeType.rect;
  const txt = (text: string, x: number, y: number, w: number, h: number, o: PptxGenJS.TextPropsOptions = {}) =>
    s.addText(text, { x: i(x), y: i(y), w: i(w), h: i(h), fontFace: FONT, fontSize: pt(11), color: C.black, margin: 0, valign: "middle", ...o });
  if (!g) { txt("프로젝트 일정(WBS 시작 · 종료일)이 없어 간트를 그릴 수 없습니다.", LX, top, 800, 20); return top + 24; }
  let y = top;
  for (const m of g.months) {
    s.addShape(R, { x: i(AX + m.left), y: i(y), w: i(m.width), h: i(18), fill: { color: C.black }, line: { color: "FFFFFF", width: 0.5 } });
    if (m.width > 30) txt(m.label, AX + m.left, y, m.width, 18, { color: "FFFFFF", bold: true, align: "center" });
  }
  ["계획", "실적", "판정"].forEach((h, k) => {
    s.addShape(R, { x: i(CX + k * 60), y: i(y), w: i(60), h: i(18), fill: { color: C.black }, line: { color: C.black, width: 0 } });
    txt(h, CX + k * 60, y, 60, 18, { color: "FFFFFF", bold: true, align: "center", fontSize: pt(12) });
  });
  y += 18;
  txt("프로젝트 주차", LX, y, 180, 16, { fontSize: pt(10), color: "555555" });
  for (let w = 1; w <= g.nWeeks; w++) {
    const cur = w === meta.week.value;
    s.addShape(R, { x: i(AX + (w - 1) * g.weekW), y: i(y), w: i(g.weekW), h: i(16), fill: { color: cur ? C.cur : "FFFFFF" }, line: { color: C.grid, width: 0.5 } });
    txt(String(w), AX + (w - 1) * g.weekW, y, g.weekW, 16, { fontSize: pt(10), align: "center", bold: cur });
  }
  y += 18;
  txt("단계", LX, y, 180, 30, { bold: true, fontSize: pt(12) });
  slide1.phases.forEach((p, k) => {
    if (!p.start.value || !p.end.value) return;
    const x = AX + g.px(p.start.value), w = g.span(p.start.value, p.end.value);
    s.addShape(R, { x: i(x), y: i(y + 2 + (k % 2) * 14), w: i(w), h: i(12), fill: { color: k % 2 ? C.gray : C.dark }, line: { color: "FFFFFF", width: 1 } });
    txt(`${p.phase} ${fmtMd(p.start.value)}~${fmtMd(p.end.value)}`, x + 4, y + 2 + (k % 2) * 14, Math.max(w - 4, 10), 12, { color: "FFFFFF", bold: true, fontSize: pt(10), fit: "shrink" });
  });
  y += 32;
  const stages = stageBands(d.model);
  if (stages.length) {
    txt("단기 프로젝트 단계", LX, y, 180, 30, { bold: true, fontSize: pt(12) });
    stages.forEach((st, k) => {
      const x = AX + g.px(st.start), w = g.span(st.start, st.end);
      s.addShape(R, { x: i(x), y: i(y + 2 + (k % 2) * 14), w: i(w), h: i(12), fill: { color: k % 2 ? C.stage2 : C.stage }, line: { color: "FFFFFF", width: 1 } });
      txt(bandLabel(st.name, `${fmtMd(st.start)}~${fmtMd(st.end)}`, w), x + 4, y + 2 + (k % 2) * 14, Math.max(w - 4, 10), 12, { color: "FFFFFF", bold: true, fontSize: pt(10), fit: "shrink" });
    });
    y += 32;
  }
  const ms = slide1.milestones.filter((m) => m.date.value).map((m) => ({ x: AX + g.px(m.date.value!), text: `${t(m.name)} ${fmtMd(m.date.value!)}` }));
  const lanes = milestoneLanes(ms.map((o) => ({ x: o.x, w: labelWidth(o.text) })));
  const nLanes = Math.max(1, ...lanes.map((l) => l + 1));
  txt("마일스톤", LX, y, 180, 30, { bold: true, fontSize: pt(12) });
  ms.forEach(({ x, text }, k) => {
    s.addShape(d.pptx.ShapeType.diamond, { x: i(x - 5), y: i(y + 3), w: i(10), h: i(10), fill: { color: C.black }, line: { color: C.black, width: 0 } });
    const w = Math.max(120, labelWidth(text) + 12);
    txt(text, x - w / 2, y + 14 + lanes[k] * 12, w, 12, { fontSize: pt(10), align: "center" });
  });
  y += 32 + (nLanes - 1) * 12;
  for (const row of slide1.gantt) {
    if (row.isTotal) s.addShape(R, { x: i(LX), y: i(y), w: i(1200), h: i(22), fill: { color: C.tot }, line: { color: C.tot, width: 0 } });
    txt(t(row.label), LX + 4, y, 186, 22, { fontSize: pt(12), bold: row.isTotal || row.isSprint });
    const cw = d.model.meta.week.value;
    if (cw) s.addShape(R, { x: i(AX + (cw - 1) * g.weekW), y: i(y), w: i(g.weekW), h: i(22), fill: { color: C.cur }, line: { color: C.cur, width: 0 } });
    if (row.start.value && row.end.value) {
      const x = AX + g.px(row.start.value), w = g.span(row.start.value, row.end.value);
      s.addShape(R, { x: i(x), y: i(y + 4), w: i(w), h: i(14), fill: { color: row.isSprint ? "FF0000" : C.plan, transparency: row.isSprint ? 92 : 78 }, line: { color: row.isSprint ? C.red : C.plan, width: row.isSprint ? 1.5 : 0.75 } });
      const a = Math.min(100, row.actual.value ?? 0);
      if (a > 0) s.addShape(R, { x: i(x), y: i(y + 8), w: i((w * a) / 100), h: i(6), fill: { color: C.actual }, line: { color: C.actual, width: 0 } });
      if (row.isSprint && meta.dDay.value !== null) txt(`D-${meta.dDay.value}`, x + w + 4, y + 3, 50, 16, { bold: true, color: C.red });
    }
    txt(t(row.plan, fmtPct), CX, y, 60, 22, { align: "center", fontSize: pt(12) });
    txt(t(row.actual, fmtPct), CX + 60, y, 60, 22, { align: "center", bold: true, fontSize: pt(12) });
    txt(row.verdict.value ? VERDICT_LABEL[row.verdict.value] : "-", CX + 120, y, 60, 22, { align: "center", bold: true, fontSize: pt(12), color: row.verdict.value ? VERDICT_COLOR[row.verdict.value] : C.black });
    s.addShape(d.pptx.ShapeType.line, { x: i(LX), y: i(y + 22), w: i(1200), h: 0, line: { color: "D9D9D9", width: 0.5 } });
    y += 22;
  }
  const tx = AX + g.px(meta.asOf);
  s.addShape(d.pptx.ShapeType.line, { x: i(tx), y: i(top + 34), w: 0, h: i(y - top - 34), line: { color: C.red, width: 1.5 } });
  txt(`오늘 ${fmtMd(meta.asOf)}`, tx - 30, y + 2, 60, 12, { fontSize: pt(10), color: C.red, align: "center" });
  return y + 16;
}

/**
 * @file src/lib/progress-report/pptx/slides-1-2.ts
 * @description
 * PPTX 1장(진행 현황) · 2장(진도 상세).
 *
 * 초보자 가이드:
 * 1. 1장: 간트(도형) + 영역별 현황 표 + 주차별 누계 진도 차트(막대 계획 · 실적 + 선 달성률 보조 축)
 * 2. 2장: 주차별 진도 표(보고 주차 #E4ECFF) + 대분류별 진도 + 단기 프로젝트 작업별 진도 (넘치면 다음 장)
 */

import type PptxGenJS from "pptxgenjs";
import { fmtMd, fmtPct, fmtRange } from "../format";
import { drawGantt } from "./gantt";
import { newSlide, sub, type Deck } from "./frame";
import { C, FONT, TABLE_OPTS, i, t, td, tdCur, tdL, tdVerdict, th } from "./style";

export function slide1(d: Deck) {
  const s = newSlide(d, "진행 현황");
  const { slide1: m, slide2 } = d.model;
  sub(d, s, 40, 84 - 26, 1200, "전체 일정 · 현재 위치", "(일정 · 진척 · 마일스톤 = WBS, 계획 % = 기준일까지 경과 비율)");
  const bottom = drawGantt(d, s, 92);
  const y = Math.max(bottom + 8, 430);
  sub(d, s, 40, y, 590, "영역별 현황", slide2.sprintName.value ? `(${slide2.sprintName.value})` : undefined);
  const rows: PptxGenJS.TableRow[] = [[th("영역"), th("작업"), th("계획"), th("실적"), th("이슈"), th("협의"), th("판정")]];
  for (const a of m.areas.slice(0, 7)) {
    rows.push([tdL(a.subNames.value ? `${t(a.name)} (${a.subNames.value})` : t(a.name), { bold: true }), td(t(a.count)), td(t(a.plan, fmtPct)), td(t(a.actual, fmtPct), { bold: true }),
      td(a.issueCount.value ? t(a.issues) : "-", { color: a.issueCount.value ? C.red : C.black, bold: !!a.issueCount.value }), td(a.discussions.value ? t(a.discussions) : "-"), tdVerdict(a.verdict)]);
  }
  if (m.areas.length === 0) rows.push([tdL("영역이 정해진 작업이 없습니다.", { colspan: 7 })]);
  s.addTable(rows, { ...TABLE_OPTS, x: i(40), y: i(y + 32), w: i(590), colW: [170, 50, 60, 60, 110, 80, 60].map(i), rowH: i(20) });
  sub(d, s, 660, y, 580, "주차별 누계 진도", "(가중치 기준)");
  const labels = m.chart.weeks.map((w) => `${w}주`);
  const vals = (cells: { value: number | null }[]) => cells.map((c) => (c.value === null ? null : Math.round(c.value * 10) / 10)) as unknown as number[];
  // 여러 종류 차트는 두 번째 인자가 옵션이다 (pptxgenjs addChartDefinition: tmpOpt = data || opt)
  const combo = [
    { type: d.pptx.ChartType.bar, data: [{ name: "계획 누계", labels, values: vals(m.chart.plan) }, { name: "실적 누계", labels, values: vals(m.chart.actual) }], options: { chartColors: [C.plan, C.actual], barGapWidthPct: 60 } },
    { type: d.pptx.ChartType.line, data: [{ name: "달성률", labels, values: vals(m.chart.rate) }], options: { chartColors: [C.rate], secondaryValAxis: true, secondaryCatAxis: true, lineDataSymbol: "circle", lineDataSymbolSize: 5 } },
  ];
  s.addChart(combo as never, {
    x: i(660), y: i(y + 32), w: i(580), h: i(720 - 56 - (y + 32)),
    valAxes: [{ valAxisMinVal: 0, valAxisMaxVal: 100, valAxisLabelFontSize: 8 }, { valAxisMinVal: 0, valAxisLabelFontSize: 8, valGridLine: { style: "none" } }],
    catAxes: [{ catAxisLabelFontSize: 8 }, { catAxisHidden: true }],
    showLegend: true, legendPos: "b", legendFontSize: 8, legendFontFace: FONT,
  } as never);
}

export function slide2(d: Deck) {
  const { chart, gantt } = d.model.slide1;
  const { sprintTasks, sprintName } = d.model.slide2;
  const cur = d.model.meta.week.value;
  const PER = 10;
  const pages = Math.max(1, Math.ceil(sprintTasks.length / PER));
  for (let p = 0; p < pages; p++) {
    const s = newSlide(d, "진도 상세");
    let y = 92 - 26;
    if (p === 0) {
      sub(d, s, 40, y, 1200, "주차별 진도 (%)");
      const isCur = (k: number) => chart.weeks[k] === cur;
      const head: PptxGenJS.TableRow = [th("구분"), ...chart.weeks.map((w, k) => th(`${w}주차\n${fmtMd(chart.weekEnds[k])}`, isCur(k) ? { border: [{ type: "solid", pt: 0.75, color: C.grid }, { type: "solid", pt: 0.75, color: C.grid }, { type: "solid", pt: 2.5, color: "7E84FF" }, { type: "solid", pt: 0.75, color: C.grid }] } : {}))];
      const line = (label: string, cells: { value: number | null }[]): PptxGenJS.TableRow => [td(label, { bold: true }), ...cells.map((c, k) => (isCur(k) ? tdCur : td)(chart.weeks[k] > (cur ?? 0) && c.value === null ? "" : t(c as never, fmtPct)))];
      s.addTable([head, line("계획", chart.plan), line("실적", chart.actual), line("달성률", chart.rate)], { ...TABLE_OPTS, x: i(40), y: i(y + 32), w: i(1200), rowH: i(22) });
      y = 300 - 26;
      sub(d, s, 40, y, 560, "대분류별 진도");
      const rows: PptxGenJS.TableRow[] = [[th("대분류"), th("기간"), th("가중치"), th("계획"), th("실적"), th("판정")]];
      for (const g of gantt) {
        const o = g.isTotal ? { fill: { color: C.tot }, bold: true } : {};
        rows.push([tdL(t(g.label), o), td(fmtRange(g.start.value, g.end.value), o), td(t(g.weight), o), td(t(g.plan, fmtPct), o), td(t(g.actual, fmtPct), { ...o, bold: true }), tdVerdict(g.verdict, o)]);
      }
      s.addTable(rows, { ...TABLE_OPTS, x: i(40), y: i(y + 32), w: i(560), colW: [170, 110, 60, 70, 70, 80].map(i), rowH: i(22) });
    }
    const sx = p === 0 ? 630 : 40, sw = p === 0 ? 610 : 1200;
    sub(d, s, sx, y, sw, `${t(sprintName)} 작업별 진도`, d.model.meta.dDay.value !== null ? `(D-${d.model.meta.dDay.value})` : undefined);
    const rows: PptxGenJS.TableRow[] = [[th("영역"), th("작업"), th("종료"), th("계획"), th("실적"), th("판정")]];
    for (const r of sprintTasks.slice(p * PER, (p + 1) * PER)) {
      rows.push([td(r.sub.value ? `${t(r.area)} · ${r.sub.value}` : t(r.area)), tdL(`${t(r.code)} ${t(r.name)}`), td(t(r.end, fmtMd)), td(t(r.plan, fmtPct)), td(t(r.actual, fmtPct), { bold: true }), tdVerdict(r.verdict)]);
    }
    if (!sprintTasks.length) rows.push([tdL("단기 프로젝트가 정해지지 않았습니다.", { colspan: 6 })]);
    s.addTable(rows, { ...TABLE_OPTS, x: i(sx), y: i(y + 32), w: i(sw), rowH: i(22) });
  }
}


/**
 * @file src/lib/progress-report/pptx/slides-3-5.ts
 * @description
 * PPTX 3장(이슈사항) · 4장(협의사항 · 계획 변경) · 5장(금주 진행 · 차주 계획). 넘치면 같은 제목으로 다음 장.
 *
 * 초보자 가이드:
 * 1. 이슈는 한 장에 2건 (해결책 표가 길어서)
 * 2. 협의는 한 장에 6건, 계획 변경은 협의 마지막 장 아래 (6건 넘으면 다음 장)
 * 3. 5장 표는 한 장에 12줄
 */

import type PptxGenJS from "pptxgenjs";
import { fmtMd, fmtPct } from "../format";
import { newSlide, sub, type Deck } from "./frame";
import { C, FONT, TABLE_OPTS, i, pt, t, td, tdL, th } from "./style";

const chunk = <T,>(a: T[], n: number): T[][] => (a.length ? Array.from({ length: Math.ceil(a.length / n) }, (_, k) => a.slice(k * n, (k + 1) * n)) : [[]]);

export function slide3(d: Deck) {
  const { issues, summary } = d.model.slide3;
  for (const page of chunk(issues, 2)) {
    const s = newSlide(d, "이슈사항");
    sub(d, s, 40, 66, 1200, "이슈 및 해결 방안 (★ 권장안)", t(summary));
    let y = 104;
    if (!page.length) s.addText("진행보고에 올릴 이슈가 없습니다.", { x: i(40), y: i(y), w: i(800), h: i(20), fontFace: FONT, fontSize: pt(13), margin: 0 });
    for (const it of page) {
      s.addText([
        { text: `${t(it.code)}  ${t(it.title)}`, options: { bold: true, fontSize: pt(14) } },
        { text: `   [${t(it.area)}]  우선순위 ${t(it.priority)} · 발생 ${t(it.reportDate, fmtMd)} · 담당 ${t(it.assignee)}`, options: { fontSize: pt(12), color: "333333" } },
      ], { x: i(40), y: i(y), w: i(1200), h: i(20), fontFace: FONT, margin: 0 });
      s.addText(`영향: ${t(it.impact)}`, { x: i(40), y: i(y + 22), w: i(1200), h: i(18), fontFace: FONT, fontSize: pt(13), margin: 0 });
      const rows: PptxGenJS.TableRow[] = [[th("안"), th("해결책"), th("추가 공수"), th("일정 영향"), th("단점 · 위험")]];
      for (const so of it.solutions) {
        const o = so.recommended ? { fill: { color: C.cur }, bold: true } : {};
        rows.push([td(`${so.recommended ? "★ " : ""}${t(so.key)}`, o), tdL(t(so.content), o), td(t(so.effort), o), td(t(so.scheduleImpact), o), tdL(t(so.risk), o)]);
      }
      if (!it.solutions.length) rows.push([tdL("해결책이 없습니다.", { colspan: 5 })]);
      s.addTable(rows, { ...TABLE_OPTS, x: i(40), y: i(y + 44), w: i(1200), colW: [50, 680, 110, 140, 220].map(i), rowH: i(22) });
      const h = 44 + rows.length * 22;
      s.addText(t(it.decision), { x: i(40), y: i(y + h + 4), w: i(1200), h: i(18), fontFace: FONT, fontSize: pt(12), bold: true, margin: 0 });
      y += h + 40;
    }
  }
}

export function slide4(d: Deck) {
  const { discussions, planChanges } = d.model.slide4;
  const pages = chunk(discussions, 6);
  const changePages = chunk(planChanges, 6);
  pages.forEach((page, k) => {
    const s = newSlide(d, "협의사항 · 계획 변경");
    sub(d, s, 40, 66, 1200, "협의사항");
    const rows: PptxGenJS.TableRow[] = [[th("No."), th("영역"), th("협의 주제"), th("정해야 하는 이유"), th("참여"), th("선택지 · 쟁점"), th("기한"), th("상태"), th("결과 · 근거 회의")]];
    for (const x of page) rows.push([td(t(x.code)), td(t(x.area)), tdL(t(x.title), { bold: true }), tdL(t(x.reason)), td(t(x.participants)), tdL(t(x.options)), td(t(x.dueDate, fmtMd)), td(t(x.status)), tdL(x.meeting.value ? `${t(x.decision)}\n${x.meeting.value}` : t(x.decision))]);
    if (!page.length) rows.push([tdL("진행보고에 올릴 협의가 없습니다.", { colspan: 9 })]);
    s.addTable(rows, { ...TABLE_OPTS, x: i(40), y: i(98), w: i(1200), colW: [70, 80, 170, 190, 90, 230, 60, 70, 240].map(i), fontSize: pt(11) });
    if (k === pages.length - 1) changeTable(d, s, changePages[0], 0, 400);
  });
  changePages.slice(1).forEach((page, k) => changeTable(d, newSlide(d, "협의사항 · 계획 변경"), page, (k + 1) * 6, 66));
}

function changeTable(d: Deck, s: PptxGenJS.Slide, page: Deck["model"]["slide4"]["planChanges"], start: number, y: number) {
  sub(d, s, 40, y, 1200, "계획 변경", d.model.meta.baselineVersion ? `(계획 기준 v${d.model.meta.baselineVersion})` : "(계획 기준 미확정)");
  const rows: PptxGenJS.TableRow[] = [[th("No."), th("협의일"), th("변경 내용 (전 → 후)"), th("사유"), th("근거 회의")]];
  page.forEach((p, k) => rows.push([td(String(start + k + 1)), td(t(p.date, fmtMd)), tdL(t(p.content)), tdL(t(p.reason)), td(t(p.meeting))]));
  if (!page.length) rows.push([tdL("이번 보고까지 계획 변경이 없습니다.", { colspan: 5 })]);
  s.addTable(rows, { ...TABLE_OPTS, x: i(40), y: i(y + 32), w: i(1200), colW: [40, 80, 560, 380, 140].map(i), fontSize: pt(11) });
}

export function slide5(d: Deck) {
  const { thisWeek, unplanned, unplannedTotal, nextPlan, nextPlanSource } = d.model.slide5;
  const range = d.model.meta.weekRange.value ? d.model.meta.weekRange.value.split(" ~ ").map(fmtMd).join(" ~ ") : "";
  const PER = 12;
  const n = Math.max(1, Math.ceil(Math.max(thisWeek.length, nextPlan.length) / PER));
  for (let p = 0; p < n; p++) {
    const s = newSlide(d, "금주 진행 · 차주 계획");
    sub(d, s, 40, 66, 590, "금주 진행", range && `(${range})`);
    const a: PptxGenJS.TableRow[] = [[th("WBS"), th("진행 내용"), th("진척"), th("담당")]];
    for (const r of thisWeek.slice(p * PER, (p + 1) * PER)) a.push([td(t(r.code)), tdL(t(r.title)), td(t(r.progress, fmtPct)), td(t(r.owner))]);
    if (!thisWeek.length) a.push([tdL("제출된 주간보고가 없습니다.", { colspan: 4 })]);
    s.addTable(a, { ...TABLE_OPTS, x: i(40), y: i(98), w: i(590), colW: [60, 390, 60, 80].map(i), rowH: i(22) });
    if (p === n - 1) {
      const uy = 98 + a.length * 22 + 20;
      sub(d, s, 40, uy, 590, "계획 외 작업", "(WBS 에 없는 요청 작업)");
      const u: PptxGenJS.TableRow[] = [[th("작업"), th("요청 · 사유"), th("공수")]];
      for (const r of unplanned.slice(0, 6)) u.push([tdL(t(r.title)), tdL(t(r.reason)), td(t(r.effort, (v) => `${v}일`))]);
      if (unplanned.length) u.push([td("합계", { colspan: 2, bold: true, fill: { color: C.tot } }), td(t(unplannedTotal, (v) => `${v}일`), { bold: true, fill: { color: C.tot } })]);
      else u.push([tdL("없음", { colspan: 3 })]);
      s.addTable(u, { ...TABLE_OPTS, x: i(40), y: i(uy + 32), w: i(590), colW: [260, 270, 60].map(i), rowH: i(22) });
    }
    sub(d, s, 660, 66, 580, "차주 계획", nextPlanSource === "wbs" ? "(주간보고 차주 계획이 없어 WBS 일정으로 채움)" : undefined);
    const b: PptxGenJS.TableRow[] = [[th("WBS"), th("계획 내용"), th("종료 예정")]];
    for (const r of nextPlan.slice(p * PER, (p + 1) * PER)) b.push([td(t(r.code)), tdL(t(r.title)), td(t(r.due, fmtMd))]);
    if (!nextPlan.length) b.push([tdL("차주 계획이 없습니다.", { colspan: 3 })]);
    s.addTable(b, { ...TABLE_OPTS, x: i(660), y: i(98), w: i(580), colW: [60, 440, 80].map(i), rowH: i(22) });
  }
}

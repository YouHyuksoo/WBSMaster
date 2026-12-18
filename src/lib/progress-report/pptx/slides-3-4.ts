/**
 * @file src/lib/progress-report/pptx/slides-3-4.ts
 * @description
 * PPTX 3장(전주 실적 · 금주 계획) · 4장(이슈 · 협의사항 · 계획 변경, 맨 뒤). 넘치면 같은 제목으로 다음 장.
 *
 * 초보자 가이드:
 * 1. 4장은 위에서부터 이슈 → 협의사항 → 계획 변경을 쌓는다. 아래 끝(BOTTOM)을 넘는 덩어리부터 같은 제목의 다음 장으로 넘긴다
 * 2. 쌓으려면 표 높이를 미리 알아야 해서 줄 높이를 글자 수로 어림한다 (rowHeight)
 * 3. 3장 표는 한 장에 12줄
 * 4. 모델 칸 이름은 그대로다: slide5 → 3장, slide3(이슈) · slide4(협의 · 계획 변경) → 4장
 */

import type PptxGenJS from "pptxgenjs";
import { fmtMd, fmtPct, reportDates } from "../format";
import { newSlide, sub, type Deck } from "./frame";
import { C, FONT, TABLE_OPTS, i, pt, t, td, tdL, th } from "./style";

export const RECORDS_TITLE = "이슈 · 협의사항 · 계획 변경";
/** 보고는 월요일: 전주 실적 = 보고 주차(월~금), 금주 계획 = 보고일이 든 주(월~금) */
export const WEEK_TITLE = "전주 실적 · 금주 계획";
const TOP = 66;
/** 이 아래는 쪽 번호 · 로고 자리 */
const BOTTOM = 660;
const HEAD_H = 24;
const GAP = 20;
const FONT_PX = 12;
const ISSUE_COLS = [50, 680, 110, 140, 220];
const DISC_COLS = [70, 80, 170, 190, 90, 230, 60, 70, 240];
const CHANGE_COLS = [40, 80, 560, 380, 140];

type Row = PptxGenJS.TableRow;
interface Flow { d: Deck; s: PptxGenJS.Slide; y: number }
interface BodyRow { cells: Row; h: number }

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

/** 칸 폭에 글자가 몇 줄로 접히는지 어림 (한글 한 글자 폭 ≈ 글자 크기, 영문은 더 좁아 넉넉하게 잡힌다) */
export function lineCount(text: string, widthPx: number, fontPx = FONT_PX): number {
  const per = Math.max(1, Math.floor((widthPx - 10) / fontPx));
  return text.split("\n").reduce((n, l) => n + Math.max(1, Math.ceil(l.length / per)), 0);
}

/** 표 한 줄 높이(px): 가장 많이 접히는 칸 기준, 최소 22 */
export function rowHeight(texts: string[], colW: number[]): number {
  const lines = Math.max(1, ...texts.map((x, k) => lineCount(x, colW[k])));
  return Math.max(22, lines * 16 + 6);
}

function nextPage(f: Flow) {
  f.s = newSlide(f.d, RECORDS_TITLE);
  f.y = TOP;
}

function issueBlocks(f: Flow) {
  const { issues, summary } = f.d.model.slide3;
  const head = () => { sub(f.d, f.s, 40, f.y, 1200, "이슈 및 해결 방안 (★ 권장안)", t(summary)); f.y += 38; };
  head();
  if (!issues.length) {
    f.s.addText("진행보고에 올릴 이슈가 없습니다.", { x: i(40), y: i(f.y), w: i(800), h: i(20), fontFace: FONT, fontSize: pt(13), margin: 0 });
    f.y += 20 + GAP;
    return;
  }
  let firstOnPage = true;
  for (const it of issues) {
    const rows: Row[] = [[th("안"), th("해결책"), th("추가 공수"), th("일정 영향"), th("단점 · 위험")]];
    const hs = [22];
    for (const so of it.solutions) {
      const o = so.recommended ? { fill: { color: C.cur }, bold: true } : {};
      const x = [`${so.recommended ? "★ " : ""}${t(so.key)}`, t(so.content), t(so.effort), t(so.scheduleImpact), t(so.risk)];
      rows.push([td(x[0], o), tdL(x[1], o), td(x[2], o), td(x[3], o), tdL(x[4], o)]);
      hs.push(rowHeight(x, ISSUE_COLS));
    }
    if (!it.solutions.length) { rows.push([tdL("해결책이 없습니다.", { colspan: 5 })]); hs.push(22); }
    // 머리 두 줄(44) + 표 + 결정 줄(22)
    const tableH = sum(hs);
    const h = 44 + tableH + 22;
    if (!firstOnPage && f.y + h > BOTTOM) { nextPage(f); head(); }
    firstOnPage = false;
    const y = f.y;
    f.s.addText([
      { text: `${t(it.code)}  ${t(it.title)}`, options: { bold: true, fontSize: pt(14) } },
      { text: `   [${t(it.area)}]  우선순위 ${t(it.priority)} · 발생 ${t(it.reportDate, fmtMd)} · 담당 ${t(it.assignee)}`, options: { fontSize: pt(12), color: "333333" } },
    ], { x: i(40), y: i(y), w: i(1200), h: i(20), fontFace: FONT, margin: 0 });
    f.s.addText(`영향: ${t(it.impact)}`, { x: i(40), y: i(y + 22), w: i(1200), h: i(18), fontFace: FONT, fontSize: pt(13), margin: 0 });
    f.s.addTable(rows, { ...TABLE_OPTS, x: i(40), y: i(y + 44), w: i(1200), colW: ISSUE_COLS.map(i), rowH: hs.map(i) });
    f.s.addText(t(it.decision), { x: i(40), y: i(y + 44 + tableH + 4), w: i(1200), h: i(18), fontFace: FONT, fontSize: pt(12), bold: true, margin: 0 });
    f.y += h + 18;
  }
}

/** 소제목 + 표를 쌓고, 자리가 모자라면 남은 줄을 다음 장에 같은 소제목으로 잇는다 */
function flowTable(f: Flow, title: string, note: string | undefined, head: Row, body: BodyRow[], empty: Row, colW: number[]) {
  let k = 0;
  do {
    if (f.y > TOP && f.y + 32 + HEAD_H + (body[k]?.h ?? 24) > BOTTOM) nextPage(f);
    sub(f.d, f.s, 40, f.y, 1200, title, note);
    f.y += 32;
    const rows: Row[] = [head];
    const hs = [HEAD_H];
    if (!body.length) { rows.push(empty); hs.push(24); }
    // 한 장에 적어도 한 줄은 넣는다 (한 줄이 장보다 길어도 멈추지 않게)
    while (k < body.length && (rows.length === 1 || f.y + sum(hs) + body[k].h <= BOTTOM)) { rows.push(body[k].cells); hs.push(body[k].h); k += 1; }
    f.s.addTable(rows, { ...TABLE_OPTS, x: i(40), y: i(f.y), w: i(1200), colW: colW.map(i), rowH: hs.map(i), fontSize: pt(11) });
    f.y += sum(hs) + GAP;
  } while (k < body.length);
}

export function slide3(d: Deck) {
  const { thisWeek, unplanned, unplannedTotal, nextPlan, nextPlanSource } = d.model.slide5;
  const rd = reportDates(d.model.meta.weekRange.value);
  const showState = thisWeek.some(row => row.status);
  const PER = 12;
  const n = Math.max(1, Math.ceil(Math.max(thisWeek.length, nextPlan.length) / PER));
  for (let p = 0; p < n; p++) {
    const s = newSlide(d, WEEK_TITLE);
    sub(d, s, 40, 66, 590, "전주 실적", rd ? `(${rd.resultRange})` : undefined);
    const a: PptxGenJS.TableRow[] = [[th("WBS"), th("진행 내용"), ...(showState ? [th("상태")] : []), th("진척률"), th("담당")]];
    for (const r of thisWeek.slice(p * PER, (p + 1) * PER)) a.push([td(t(r.code)), tdL(t(r.title)), ...(showState ? [td(r.status ? t(r.status) : "-")] : []), td(t(r.progress, fmtPct)), td(t(r.owner))]);
    if (!thisWeek.length) a.push([tdL("-", { colspan: 4 })]);
    s.addTable(a, { ...TABLE_OPTS, x: i(40), y: i(98), w: i(590), colW: (showState ? [54, 306, 82, 68, 80] : [60, 382, 68, 80]).map(i), rowH: i(22) });
    if (p === n - 1) {
      const uy = 98 + a.length * 22 + 20;
      sub(d, s, 40, uy, 590, "계획 외 작업", "(WBS 에 없는 요청 작업)");
      const u: PptxGenJS.TableRow[] = [[th("작업"), th("요청 · 사유"), th("공수")]];
      for (const r of unplanned.slice(0, 6)) u.push([tdL(t(r.title)), tdL(t(r.reason)), td(t(r.effort, (v) => `${v}일`))]);
      if (unplanned.length) u.push([td("합계", { colspan: 2, bold: true, fill: { color: C.tot } }), td(t(unplannedTotal, (v) => `${v}일`), { bold: true, fill: { color: C.tot } })]);
      else u.push([tdL("없음", { colspan: 3 })]);
      s.addTable(u, { ...TABLE_OPTS, x: i(40), y: i(uy + 32), w: i(590), colW: [260, 270, 60].map(i), rowH: i(22) });
    }
    sub(d, s, 660, 66, 580, "금주 계획", [rd && `(${rd.planRange})`, nextPlanSource === "wbs" && "(WBS 일정 기준)"].filter(Boolean).join(" ") || undefined);
    const b: PptxGenJS.TableRow[] = [[th("WBS"), th("계획 내용"), th("종료 예정")]];
    for (const r of nextPlan.slice(p * PER, (p + 1) * PER)) b.push([td(t(r.code)), tdL(t(r.title)), td(t(r.due, fmtMd))]);
    if (!nextPlan.length) b.push([tdL("금주 계획이 없습니다.", { colspan: 3 })]);
    s.addTable(b, { ...TABLE_OPTS, x: i(660), y: i(98), w: i(580), colW: [60, 440, 80].map(i), rowH: i(22) });
  }
}

export function slide4(d: Deck) {
  const f: Flow = { d, s: newSlide(d, RECORDS_TITLE), y: TOP };
  issueBlocks(f);
  const { discussions, planChanges } = d.model.slide4;
  const discRows: BodyRow[] = discussions.map((x) => {
    const v = [t(x.code), t(x.area), t(x.title), t(x.reason), t(x.participants), t(x.options), t(x.dueDate, fmtMd), t(x.status), x.meeting.value ? `${t(x.decision)}\n${x.meeting.value}` : t(x.decision)];
    return { cells: [td(v[0]), td(v[1]), tdL(v[2], { bold: true }), tdL(v[3]), td(v[4]), tdL(v[5]), td(v[6]), td(v[7]), tdL(v[8])], h: rowHeight(v, DISC_COLS) };
  });
  flowTable(f, "협의사항", undefined,
    [th("No."), th("영역"), th("협의 주제"), th("정해야 하는 이유"), th("참여"), th("선택지 · 쟁점"), th("기한"), th("상태"), th("결과 · 근거 회의")],
    discRows, [tdL("진행보고에 올릴 협의가 없습니다.", { colspan: 9 })], DISC_COLS);
  const changeRows: BodyRow[] = planChanges.map((p, k) => {
    const v = [String(k + 1), t(p.date, fmtMd), t(p.content), t(p.reason), t(p.meeting)];
    return { cells: [td(v[0]), td(v[1]), tdL(v[2]), tdL(v[3]), td(v[4])], h: rowHeight(v, CHANGE_COLS) };
  });
  flowTable(f, "계획 변경", d.model.meta.baselineVersion ? `(계획 기준 v${d.model.meta.baselineVersion})` : "(계획 기준 미확정)",
    [th("No."), th("협의일"), th("변경 내용 (전 → 후)"), th("사유"), th("근거 회의")],
    changeRows, [tdL("이번 보고까지 계획 변경이 없습니다.", { colspan: 5 })], CHANGE_COLS);
}

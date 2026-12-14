/**
 * @file src/app/dashboard/weekly-report/progress/components/slide-kit.tsx
 * @description
 * 고객 진행보고 슬라이드 공용 부품 — 슬라이드 틀 · 소제목 · 값 칸(V) · 판정 · 날짜/퍼센트 표시.
 *
 * 초보자 가이드:
 * 1. V 는 Cell 하나를 그린다. 값이 없으면 "-", 출처 보기를 켜면 "-" 를 눌러 그 값을 넣는 화면으로 간다
 * 2. 값 위에 마우스를 올리면 출처(어느 화면의 어느 칸)가 보인다
 * 3. PPTX(src/lib/progress-report/pptx)도 같은 표시 규칙(fmtPct · fmtMd · VERDICT_LABEL)을 쓴다
 */

"use client";

import { createContext, useContext, type ReactNode } from "react";
import { REPORT_FIELDS, fieldHref } from "@/lib/progress-report/fields";
import { VERDICT_LABEL, fmtMd, fmtPct, logoUrl, reportDates, slideTitle } from "@/lib/progress-report/format";
import type { Cell, Verdict } from "@/lib/progress-report/types";
import type { ReportModel } from "@/lib/progress-report/model";

export { fmtMd, fmtPct };

interface Ctx { showSources: boolean; go: (href: string) => void }
export const SlideCtx = createContext<Ctx>({ showSources: false, go: () => {} });

/** Cell 값 하나 */
export function V<T>({ c, f }: { c: Cell<T>; f?: (v: T) => ReactNode }) {
  const { showSources, go } = useContext(SlideCtx);
  const meta = REPORT_FIELDS[c.field];
  const empty = c.value === null || c.value === undefined || (c.value as unknown) === "";
  if (empty) {
    if (!showSources) return <>-</>;
    return (
      <button type="button" className="miss" title={`${meta.label} — ${meta.source} (눌러서 넣기)`} onClick={() => go(fieldHref(c.field, c.ref))}>-</button>
    );
  }
  const body = f ? f(c.value as T) : String(c.value);
  return showSources ? <span className="src" title={`${meta.label} — ${meta.source}`}>{body}</span> : <>{body}</>;
}

const VERDICT_CLASS: Record<Verdict, string> = { OK: "v-ok", RISK: "v-warn", LATE: "v-err" };
export function VerdictCell({ c }: { c: Cell<Verdict> }) {
  return <V c={c} f={(v) => <span className={VERDICT_CLASS[v]}>{VERDICT_LABEL[v]}</span>} />;
}

export function Sub({ children, note }: { children: ReactNode; note?: ReactNode }) {
  return (
    <div className="sub">
      <span className="cross">+</span>
      {children}
      {note && <small>{note}</small>}
    </div>
  );
}

/** 슬라이드 틀: 빨간 세로선 제목 · 주차 · 보고일(그 주차 다음 월요일) · 로고 · 쪽 번호 */
export function Slide({ model, title, page, children }: { model: ReportModel; title: string; page: number; children: ReactNode }) {
  const { meta } = model;
  const rd = reportDates(meta.weekRange.value);
  return (
    <section className="slide" data-testid="report-slide">
      <div className="tt">
        <span className="bar" />
        <V c={meta.title} f={(t) => slideTitle(t, title)} />
      </div>
      <div className="wkno">
        <V c={meta.isoWeek} /> · <V c={meta.week} f={(w) => `${w}주차`} />{rd && ` · ${rd.reportDay} 보고`}
      </div>
      {meta.logo.value ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="logo" src={logoUrl(meta.logo.value)} alt="고객사 로고" />
      ) : (
        <div className="logo" style={{ fontSize: 11 }}><V c={meta.logo} /></div>
      )}
      {children}
      <div className="pg">{page}</div>
    </section>
  );
}

/**
 * @file src/app/dashboard/weekly-report/progress/components/Slide2.tsx
 * @description
 * 2장 진도 상세: 주차별 진도 표 + 대분류별 진도 + 단기 프로젝트(시연 개발 등) 작업별 진도.
 *
 * 초보자 가이드:
 * 1. 주차별 진도는 1장 차트와 같은 숫자 (계획 · 실적 · 달성률)
 * 2. 지난 주차 실적은 확정본 → 수기 입력 순으로 가져온다 (출처 보기로 확인)
 */

"use client";

import type { ReportModel } from "@/lib/progress-report/model";
import { fmtRange } from "@/lib/progress-report/format";
import { fmtMd, fmtPct, Slide, Sub, V, VerdictCell } from "./slide-kit";

export function Slide2({ model }: { model: ReportModel }) {
  const { chart, gantt } = model.slide1;
  const { sprintTasks, sprintName } = model.slide2;
  const cur = model.meta.week.value;
  const rows = [
    { label: "계획", cells: chart.plan },
    { label: "실적", cells: chart.actual },
    { label: "달성률", cells: chart.rate },
  ];
  return (
    <Slide model={model} title="진도 상세" page={2}>
      <Sub>주차별 진도 (%)</Sub>
      <table className="bt">
        <thead>
          <tr>
            <th>구분</th>
            {chart.weeks.map((w, i) => <th key={w} className={w === cur ? "cur" : ""}>{w}주차<br /><small>{fmtMd(chart.weekEnds[i])}</small></th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <td><b>{r.label}</b></td>
              {r.cells.map((c, i) => <td key={i} className={chart.weeks[i] === cur ? "cur" : ""}>{chart.weeks[i] > (cur ?? 0) && c.value === null ? "" : <V c={c} f={fmtPct} />}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="row2" style={{ gridTemplateColumns: "560px 1fr" }}>
        <div>
          <Sub>대분류별 진도</Sub>
          <table className="bt">
            <thead><tr><th>대분류</th><th>기간</th><th>가중치</th><th>계획</th><th>실적</th><th>판정</th></tr></thead>
            <tbody>
              {gantt.map((g) => (
                <tr key={g.key} className={g.isTotal ? "tot" : ""}>
                  <td className="l"><V c={g.label} /></td>
                  <td>{fmtRange(g.start.value, g.end.value)}</td>
                  <td><V c={g.weight} /></td>
                  <td><V c={g.plan} f={fmtPct} /></td>
                  <td><b><V c={g.actual} f={fmtPct} /></b></td>
                  <td><VerdictCell c={g.verdict} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div>
          <Sub note={model.meta.dDay.value !== null ? `(D-${model.meta.dDay.value})` : undefined}><V c={sprintName} /> 작업별 진도</Sub>
          <table className="bt">
            <thead><tr><th>영역</th><th>작업</th><th>종료</th><th>계획</th><th>실적</th><th>판정</th></tr></thead>
            <tbody>
              {sprintTasks.length === 0 && <tr><td colSpan={6} className="l">단기 프로젝트가 정해지지 않았습니다. <V c={sprintName} /></td></tr>}
              {sprintTasks.map((t) => (
                <tr key={t.key}>
                  <td><V c={t.area} />{t.sub.value && <small> · <V c={t.sub} /></small>}</td>
                  <td className="l"><V c={t.code} /> <V c={t.name} /></td>
                  <td><V c={t.end} f={fmtMd} /></td>
                  <td><V c={t.plan} f={fmtPct} /></td>
                  <td><b><V c={t.actual} f={fmtPct} /></b></td>
                  <td><VerdictCell c={t.verdict} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Slide>
  );
}

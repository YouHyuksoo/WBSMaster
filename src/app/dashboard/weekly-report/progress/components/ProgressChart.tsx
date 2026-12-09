/**
 * @file src/app/dashboard/weekly-report/progress/components/ProgressChart.tsx
 * @description
 * 1장 주차별 누계 진도 차트 (가중치 기준). 파랑 = 계획 누계, 빨강 = 실적 누계, 초록 = 달성률.
 *
 * 초보자 가이드:
 * 1. SVG 로 그린다 (PPTX 는 같은 숫자로 네이티브 차트)
 * 2. 실적이 없는 주차(미래 · 미입력)는 점을 찍지 않는다
 */

"use client";

import type { ReportModel } from "@/lib/progress-report/model";
import { fmtMd } from "./slide-kit";

const WD = 560, HT = 230, L = 34, R = 10, T = 14, B = 40;

export function ProgressChart({ model }: { model: ReportModel }) {
  const { weeks, weekEnds, plan, actual, rate } = model.slide1.chart;
  const cur = model.meta.week.value;
  if (!weeks.length) return <div className="empty">주차 정보가 없습니다.</div>;
  const iw = WD - L - R, ih = HT - T - B;
  const x = (i: number) => L + (weeks.length === 1 ? iw / 2 : (i * iw) / (weeks.length - 1));
  const y = (v: number) => T + ih - (Math.max(0, Math.min(100, v)) / 100) * ih;
  const path = (cells: { value: number | null }[]) =>
    cells.map((c, i) => (c.value === null ? null : `${x(i)},${y(c.value)}`)).filter(Boolean).join(" ");
  return (
    <div>
      <svg width={WD} height={HT} role="img" aria-label="주차별 누계 진도">
        {[0, 25, 50, 75, 100].map((g) => (
          <g key={g}>
            <line x1={L} x2={WD - R} y1={y(g)} y2={y(g)} stroke="#E5E5E5" />
            <text x={L - 4} y={y(g) + 3} fontSize={10} textAnchor="end" fill="#555">{g}</text>
          </g>
        ))}
        {weeks.map((w, i) => (
          <g key={w}>
            {w === cur && <rect x={x(i) - 12} y={T} width={24} height={ih} fill="#E4ECFF" />}
            <text x={x(i)} y={HT - B + 14} fontSize={10} textAnchor="middle" fontWeight={w === cur ? 700 : 400}>{w}주</text>
            <text x={x(i)} y={HT - B + 26} fontSize={9} textAnchor="middle" fill="#555">{fmtMd(weekEnds[i])}</text>
            {rate[i]?.value !== null && rate[i]?.value !== undefined && <text x={x(i)} y={HT - 2} fontSize={9} textAnchor="middle" fill="#55B669" fontWeight={700}>{Math.round(rate[i].value!)}%</text>}
          </g>
        ))}
        <polyline points={path(plan)} fill="none" stroke="#0070C0" strokeWidth={2} />
        <polyline points={path(actual)} fill="none" stroke="#FF0000" strokeWidth={2} />
        {actual.map((c, i) => c.value !== null && <circle key={i} cx={x(i)} cy={y(c.value)} r={3} fill="#FF0000" />)}
      </svg>
      <div style={{ display: "flex", gap: 16, fontSize: 11, justifyContent: "center" }}>
        <span><i style={{ display: "inline-block", width: 12, height: 2, background: "#0070C0", marginRight: 4, verticalAlign: "middle" }} />계획 누계</span>
        <span><i style={{ display: "inline-block", width: 12, height: 2, background: "#FF0000", marginRight: 4, verticalAlign: "middle" }} />실적 누계</span>
        <span style={{ color: "#55B669", fontWeight: 700 }}>달성률(실적 ÷ 계획)</span>
      </div>
    </div>
  );
}

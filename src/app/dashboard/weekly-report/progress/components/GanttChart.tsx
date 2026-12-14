/**
 * @file src/app/dashboard/weekly-report/progress/components/GanttChart.tsx
 * @description
 * 1장 전체 일정 간트 (시안 v8): 월 · 프로젝트 주차 머리, 단계 띠, 마일스톤, 전체 · 대분류 막대, 기준일 선(지난 주차는 그 주 일요일, 진행 중인 주차는 오늘).
 *
 * 초보자 가이드:
 * 1. 가로 820px 가 프로젝트 첫 주 월요일 ~ 종료일
 * 2. 파란 테두리 = 계획 기간, 빨간 막대 = 실적 % 만큼, 빨간 테두리 = 단기 프로젝트(시연 개발 등)
 * 3. 보고 주차 열은 #E4ECFF
 * 4. 마일스톤 이름이 가까우면 아래 줄로 엇갈려 놓는다 (milestoneLanes, PPTX 와 같은 계산)
 * 5. 단기 프로젝트 단계에 시작 · 종료일이 있으면 단계 띠 아래에 진한 빨강 띠로 그린다 (없으면 줄 자체를 그리지 않는다)
 */

"use client";

import type { ReportModel } from "@/lib/progress-report/model";
import { bandLabel, ganttGeom, labelWidth, milestoneLanes, stageBands } from "@/lib/progress-report/gantt-geom";
import { fmtMd, fmtPct, V, VerdictCell } from "./slide-kit";

const W = 820;

export function GanttChart({ model }: { model: ReportModel }) {
  const { slide1, meta } = model;
  const total = slide1.gantt.find((g) => g.isTotal);
  const geo = ganttGeom(model, W);
  if (!geo) return <div className="empty">프로젝트 일정(WBS 시작 · 종료일)이 없어 간트를 그릴 수 없습니다. <V c={total?.start ?? { value: null, field: "wbs.l1" }} /></div>;
  const { px, span, months } = geo;
  const wk = geo.weekW;
  const cur = meta.week.value;
  const cells = Array.from({ length: geo.nWeeks }, (_, i) => i + 1);
  const today = meta.asOf;
  const ms = slide1.milestones.filter((m) => m.date.value).map((m) => ({ m, x: px(m.date.value!), text: `${m.name.value ?? "-"} ${fmtMd(m.date.value!)}` }));
  const lanes = milestoneLanes(ms.map((o) => ({ x: o.x, w: labelWidth(o.text) })));
  const nLanes = Math.max(1, ...lanes.map((l) => l + 1));
  const stages = stageBands(model);
  return (
    <div className="gt">
      <div className="ghead" style={{ height: 18 }}>
        <div className="glab" />
        <div className="garea">{months.map((m) => <div key={m.label + m.left} className="gm" style={{ left: m.left, width: m.width }}>{m.width > 30 ? m.label : ""}</div>)}</div>
        <div className="gcols"><div>계획</div><div>실적</div><div>판정</div></div>
      </div>
      <div className="ghead" style={{ height: 16 }}>
        <div className="glab" style={{ fontSize: 10, color: "#555" }}>프로젝트 주차</div>
        <div className="garea">{cells.map((w) => <div key={w} className={`gwk ${w === cur ? "cur" : ""}`} style={{ left: (w - 1) * wk, width: wk }}>{w}</div>)}</div>
        <div className="gcols" />
      </div>
      <div className="grow" style={{ height: 30 }}>
        <div className="glab"><b>단계</b></div>
        <div className="garea">
          {slide1.phases.map((p, i) => p.start.value && p.end.value ? (
            <div key={p.phase} className={`gph l${i % 2}`} style={{ left: px(p.start.value), width: span(p.start.value, p.end.value) }} title={`${p.phase} ${fmtMd(p.start.value)}~${fmtMd(p.end.value)}`}>
              {p.phase} <small>{fmtMd(p.start.value)}~{fmtMd(p.end.value)}</small>
            </div>
          ) : (
            <span key={p.phase} style={{ position: "absolute", left: i * 90, top: 8, fontSize: 10 }}>{p.phase} <V c={p.start} /></span>
          ))}
        </div>
        <div className="gcols" />
      </div>
      {stages.length > 0 && (
        <div className="grow" style={{ height: 30 }}>
          <div className="glab"><b>단기 프로젝트 단계</b></div>
          <div className="garea">
            {stages.map((st, i) => {
              const range = `${fmtMd(st.start)}~${fmtMd(st.end)}`;
              const width = span(st.start, st.end);
              return <div key={st.key} className={`gph gst l${i % 2}`} style={{ left: px(st.start), width }} title={`${st.name} ${range}`}>{bandLabel(st.name, range, width)}</div>;
            })}
          </div>
          <div className="gcols" />
        </div>
      )}
      <div className="grow" style={{ height: 30 + (nLanes - 1) * 12 }}>
        <div className="glab"><b>마일스톤</b></div>
        <div className="garea">
          {ms.map(({ m, x }, k) => (
            <span key={m.key}>
              <i className="gms" style={{ left: x }} />
              <span className="gmsl" style={{ left: x, top: 15 + lanes[k] * 12 }}><V c={m.name} /> {fmtMd(m.date.value!)}</span>
            </span>
          ))}
        </div>
        <div className="gcols" />
      </div>
      {slide1.gantt.map((g) => (
        <div key={g.key} className={`grow ${g.isTotal ? "tot" : ""} ${g.isSprint ? "spr" : ""}`} style={{ height: 22 }}>
          <div className="glab"><V c={g.label} /></div>
          <div className="garea">
            {cells.map((w) => <div key={w} className={`gcell ${w === cur ? "cur" : ""}`} style={{ left: (w - 1) * wk, width: wk }} />)}
            {g.start.value && g.end.value && (
              <>
                <div className="gplan" style={{ left: px(g.start.value), width: span(g.start.value, g.end.value) }} />
                {(g.actual.value ?? 0) > 0 && <div className="gact" style={{ left: px(g.start.value), width: span(g.start.value, g.end.value) * Math.min(100, g.actual.value ?? 0) / 100 }} />}
                {g.isSprint && meta.dDay.value !== null && <span className="gdd" style={{ left: px(g.end.value) + span(g.end.value, g.end.value) + 4 }}>D-{meta.dDay.value}</span>}
              </>
            )}
          </div>
          <div className="gcols">
            <div><V c={g.plan} f={fmtPct} /></div>
            <div><b><V c={g.actual} f={fmtPct} /></b></div>
            <div><VerdictCell c={g.verdict} /></div>
          </div>
        </div>
      ))}
      <div className="gtoday" style={{ left: 190 + px(today) }}><b>기준 {fmtMd(today)}</b></div>
      <div className="glgd">
        <span><i style={{ background: "rgba(0,112,192,.22)", border: "1px solid #0070C0" }} />계획 기간</span>
        <span><i style={{ background: "#FF0000" }} />실적(진척 %)</span>
        <span><i style={{ border: "2px solid #FF0000" }} />단기 프로젝트</span>
        {stages.length > 0 && <span><i style={{ background: "#C00000" }} />단기 프로젝트 단계</span>}
        <span><i style={{ background: "#E4ECFF" }} />보고 주차</span>
      </div>
    </div>
  );
}

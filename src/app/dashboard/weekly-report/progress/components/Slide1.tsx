/**
 * @file src/app/dashboard/weekly-report/progress/components/Slide1.tsx
 * @description
 * 1장 진행 현황: 전체 일정 간트 + 영역별 현황 + 주차별 누계 진도.
 *
 * 초보자 가이드:
 * 1. 영역 행은 상위 영역 단위 (세부 영역 이름은 작게)
 * 2. 미분류 행은 영역을 안 정한 작업 (진행보고 설정 > 작업별 영역에서 정한다)
 */

"use client";

import type { ReportModel } from "@/lib/progress-report/model";
import { GanttChart } from "./GanttChart";
import { ProgressChart } from "./ProgressChart";
import { fmtPct, Slide, Sub, V, VerdictCell } from "./slide-kit";

export function Slide1({ model }: { model: ReportModel }) {
  const { slide1, slide2 } = model;
  return (
    <Slide model={model} title="진행 현황" page={1}>
      <Sub note="(일정 · 진척 · 마일스톤 = WBS, 계획 % = 기준일까지 경과 비율)">전체 일정 · 현재 위치</Sub>
      <GanttChart model={model} />
      <div className="row2" style={{ marginTop: 26 }}>
        <div>
          <Sub note={slide2.sprintName.value ? `(${slide2.sprintName.value})` : undefined}>영역별 현황</Sub>
          <table className="bt">
            <thead><tr><th>영역</th><th>작업</th><th>계획</th><th>실적</th><th>이슈</th><th>협의</th><th>판정</th></tr></thead>
            <tbody>
              {slide1.areas.length === 0 && <tr><td colSpan={7} className="l">영역이 정해진 작업이 없습니다.</td></tr>}
              {slide1.areas.map((a) => (
                <tr key={a.areaId ?? "none"}>
                  <td className="l"><b><V c={a.name} /></b>{a.subNames.value && <small style={{ marginLeft: 4, fontSize: 10 }}>(<V c={a.subNames} />)</small>}</td>
                  <td><V c={a.count} /></td>
                  <td><V c={a.plan} f={fmtPct} /></td>
                  <td><b><V c={a.actual} f={fmtPct} /></b></td>
                  <td>{a.issueCount.value ? <span className="red"><V c={a.issues} /></span> : "-"}</td>
                  <td>{a.discussions.value ? <V c={a.discussions} /> : "-"}</td>
                  <td><VerdictCell c={a.verdict} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div>
          <Sub note="(가중치 기준)">주차별 누계 진도</Sub>
          <ProgressChart model={model} />
        </div>
      </div>
    </Slide>
  );
}

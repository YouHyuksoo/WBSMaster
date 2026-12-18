/**
 * @file src/app/dashboard/weekly-report/progress/components/Slides34.tsx
 * @description
 * 3 · 4장: 전주 실적 · 금주 계획, 이슈 · 협의사항 · 계획 변경(한 장, 맨 뒤).
 *
 * 초보자 가이드:
 * 1. 4장은 위에서부터 이슈(해결책 · 권장안) → 협의사항 → 계획 변경 순서다 (2026-12-14 이슈사항 장과 협의사항 · 계획 변경 장을 한 장으로 합치고 맨 뒤로 보냈다)
 * 2. 이슈 · 협의는 고객사 결정이 필요하거나 진행보고에 올리기로 한 것만 나온다 (build-records 의 isReported*)
 * 3. 계획 변경은 계획 기준 변경 기록(사유 · 근거 회의)에서 온다
 * 4. 보고는 월요일에 한다: 전주 실적 = 보고 주차(월~금)에 한 일, 금주 계획 = 보고일이 든 주(월~금). 계획이 주간 업무보고에 없으면 그 주 WBS 작업으로 채우고 그 사실을 적는다
 * 5. 모델 칸 이름은 그대로다: slide5 → 3장, slide3(이슈) · slide4(협의 · 계획 변경) → 4장 (확정본에 저장된 모양이라 바꾸지 않는다)
 */

"use client";

import type { ReportModel } from "@/lib/progress-report/model";
import { reportDates } from "@/lib/progress-report/format";
import { fmtMd, fmtPct, Slide, Sub, V } from "./slide-kit";

export function Slide3({ model }: { model: ReportModel }) {
  const { thisWeek, unplanned, unplannedTotal, nextPlan, nextPlanSource } = model.slide5;
  const rd = reportDates(model.meta.weekRange.value);
  const showState = thisWeek.some(row => row.status);
  return (
    <Slide model={model} title="전주 실적 · 금주 계획" page={3}>
      <div className="row2" style={{ marginTop: 0 }}>
        <div>
          <Sub note={rd && `(${rd.resultRange})`}>전주 실적</Sub>
          <table className="bt">
            <thead><tr><th style={{ width: 60 }}>WBS</th><th>진행 내용</th>{showState && <th style={{ width: 76 }}>상태</th>}<th style={{ width: 60 }}>진척률</th><th style={{ width: 80 }}>담당</th></tr></thead>
            <tbody>
              {thisWeek.length === 0 && <tr><td colSpan={4} className="l"><V c={{ value: null, field: "thisWeek" }} /></td></tr>}
              {thisWeek.map((t) => (
                <tr key={t.key}><td><V c={t.code} /></td><td className="l"><V c={t.title} /></td>{showState && <td>{t.status ? <V c={t.status} /> : "—"}</td>}<td><V c={t.progress} f={fmtPct} /></td><td><V c={t.owner} /></td></tr>
              ))}
            </tbody>
          </table>
          <div style={{ marginTop: 16 }}>
            <Sub note="(WBS 에 없는 요청 작업)">계획 외 작업</Sub>
            <table className="bt">
              <thead><tr><th>작업</th><th>요청 · 사유</th><th style={{ width: 60 }}>공수</th></tr></thead>
              <tbody>
                {unplanned.length === 0 && <tr><td colSpan={3} className="l">없음</td></tr>}
                {unplanned.map((u) => (
                  <tr key={u.key}><td className="l"><V c={u.title} /></td><td className="l"><V c={u.reason} /></td><td><V c={u.effort} f={(v) => `${v}일`} /></td></tr>
                ))}
                {unplanned.length > 0 && <tr className="tot"><td colSpan={2}>합계</td><td><V c={unplannedTotal} f={(v) => `${v}일`} /></td></tr>}
              </tbody>
            </table>
          </div>
        </div>
        <div>
          <Sub note={[rd && `(${rd.planRange})`, nextPlanSource === "wbs" && "(WBS 일정 기준)"].filter(Boolean).join(" ") || undefined}>금주 계획</Sub>
          <table className="bt">
            <thead><tr><th style={{ width: 60 }}>WBS</th><th>계획 내용</th><th style={{ width: 80 }}>종료 예정</th></tr></thead>
            <tbody>
              {nextPlan.length === 0 && <tr><td colSpan={3} className="l">금주 계획이 없습니다.</td></tr>}
              {nextPlan.map((n) => (
                <tr key={n.key}><td><V c={n.code} /></td><td className="l"><V c={n.title} /></td><td><V c={n.due} f={fmtMd} /></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Slide>
  );
}

export function Slide4({ model }: { model: ReportModel }) {
  const { issues, summary } = model.slide3;
  const { discussions, planChanges } = model.slide4;
  return (
    <Slide model={model} title="이슈 · 협의사항 · 계획 변경" page={4}>
      <Sub note={<V c={summary} />}>이슈 및 해결 방안 (★ 권장안)</Sub>
      {issues.length === 0 && <div className="empty">진행보고에 올릴 이슈가 없습니다.</div>}
      {issues.map((it) => (
        <div key={it.key} className="iss">
          <div className="ihd">
            <b><V c={it.code} /></b>
            <b><V c={it.title} /></b>
            <span className="atag"><V c={it.area} /></span>
            <span>우선순위 <V c={it.priority} /></span>
            <span>발생 <V c={it.reportDate} f={fmtMd} /></span>
            <span>담당 <V c={it.assignee} /></span>
          </div>
          <div className="imp">영향: <V c={it.impact} /></div>
          <table className="bt">
            <thead><tr><th style={{ width: 50 }}>안</th><th>해결책</th><th style={{ width: 110 }}>추가 공수</th><th style={{ width: 140 }}>일정 영향</th><th style={{ width: 220 }}>단점 · 위험</th></tr></thead>
            <tbody>
              {it.solutions.length === 0 && <tr><td colSpan={5} className="l"><V c={{ value: null, field: "issue.ext", ref: it.key }} /> 해결책을 넣어 주세요.</td></tr>}
              {it.solutions.map((s, i) => (
                <tr key={i} className={s.recommended ? "rec" : ""}>
                  <td>{s.recommended ? "★ " : ""}<V c={s.key} /></td>
                  <td className="l"><V c={s.content} /></td>
                  <td><V c={s.effort} /></td>
                  <td><V c={s.scheduleImpact} /></td>
                  <td className="l"><V c={s.risk} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="note2"><b><V c={it.decision} /></b></div>
        </div>
      ))}
      <div style={{ marginTop: 20 }}>
        <Sub>협의사항</Sub>
        <table className="bt">
          <thead><tr><th>No.</th><th>영역</th><th>협의 주제</th><th>정해야 하는 이유</th><th>참여</th><th>선택지 · 쟁점</th><th>기한</th><th>상태</th><th>결과 · 근거 회의</th></tr></thead>
          <tbody>
            {discussions.length === 0 && <tr><td colSpan={9} className="l">진행보고에 올릴 협의가 없습니다.</td></tr>}
            {discussions.map((d) => (
              <tr key={d.key}>
                <td><V c={d.code} /></td>
                <td><V c={d.area} /></td>
                <td className="l"><b><V c={d.title} /></b></td>
                <td className="l"><V c={d.reason} /></td>
                <td><V c={d.participants} /></td>
                <td className="l" style={{ whiteSpace: "pre-line" }}><V c={d.options} /></td>
                <td><V c={d.dueDate} f={fmtMd} /></td>
                <td><V c={d.status} /></td>
                <td className="l"><V c={d.decision} />{d.meeting.value && <><br /><small><V c={d.meeting} /></small></>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div style={{ marginTop: 20 }}>
          <Sub note={model.meta.baselineVersion ? `(계획 기준 v${model.meta.baselineVersion})` : "(계획 기준 미확정)"}>계획 변경</Sub>
          <table className="bt">
            <thead><tr><th style={{ width: 40 }}>No.</th><th style={{ width: 80 }}>협의일</th><th>변경 내용 (전 → 후)</th><th>사유</th><th style={{ width: 140 }}>근거 회의</th></tr></thead>
            <tbody>
              {planChanges.length === 0 && <tr><td colSpan={5} className="l">이번 보고까지 계획 변경이 없습니다.</td></tr>}
              {planChanges.map((p, i) => (
                <tr key={p.key}>
                  <td>{i + 1}</td>
                  <td><V c={p.date} f={fmtMd} /></td>
                  <td className="l" style={{ whiteSpace: "pre-line" }}><V c={p.content} /></td>
                  <td className="l"><V c={p.reason} /></td>
                  <td><V c={p.meeting} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Slide>
  );
}

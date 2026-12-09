/**
 * @file src/app/dashboard/issues/components/IssueProgressFields.tsx
 * @description
 * 이슈 입력 폼의 고객 진행보고 칸 — 문제 영역 · 영향 · 막힌 작업 · 해결책(안별) · 권장안 · 고객사 결정 필요 · 결정 기한 · 고른 안.
 *
 * 초보자 가이드:
 * 1. 영역은 2단계 (영역 → 세부, 세부가 있을 때만)
 * 2. 해결책은 안(A · B …)마다 내용 · 추가 공수 · 일정 영향 · 단점, 권장안은 라디오
 * 3. 고객사 결정 필요를 켜면 결정 기한이 필수 (서버 validateIssueProgress 도 검사)
 * 4. 값 묶음 IssueProgressValue 를 통째로 받고 돌려준다
 */

"use client";

import { useWbsItems } from "@/hooks";
import { useProgressAreas } from "@/hooks/useProgressReport";
import { WbsMultiPicker } from "@/components/common/WbsMultiPicker";
import type { Solution } from "@/lib/progress-report/input";

export interface IssueProgressValue {
  areaId: string | null;
  impact: string;
  blockedWbsIds: string[];
  solutions: Solution[];
  recommendedKey: string | null;
  needsCustomerDecision: boolean;
  decisionDueDate: string;
  chosenKey: string | null;
}

export const EMPTY_ISSUE_PROGRESS: IssueProgressValue = { areaId: null, impact: "", blockedWbsIds: [], solutions: [], recommendedKey: null, needsCustomerDecision: false, decisionDueDate: "", chosenKey: null };

/** 이슈 → 폼 값 */
export function issueProgressOf(i: { areaId?: string | null; impact?: string | null; blockedWbsIds?: string[]; solutions?: Solution[] | null; recommendedKey?: string | null; needsCustomerDecision?: boolean; decisionDueDate?: string | null; chosenKey?: string | null }): IssueProgressValue {
  return {
    areaId: i.areaId ?? null, impact: i.impact ?? "", blockedWbsIds: i.blockedWbsIds ?? [], solutions: i.solutions ?? [], recommendedKey: i.recommendedKey ?? null,
    needsCustomerDecision: !!i.needsCustomerDecision, decisionDueDate: i.decisionDueDate ? i.decisionDueDate.slice(0, 10) : "", chosenKey: i.chosenKey ?? null,
  };
}

/** 폼 값 → API 본문 */
export function issueProgressBody(v: IssueProgressValue) {
  return { ...v, impact: v.impact || null, decisionDueDate: v.decisionDueDate || null, solutions: v.solutions.filter((s) => s.content.trim()) };
}

const INPUT = "w-full px-3 py-2 rounded-lg bg-surface dark:bg-background-dark border border-border dark:border-border-dark text-text dark:text-white text-sm";
const LABEL = "block text-sm font-medium text-text dark:text-white mb-1";

export function AreaSelect({ projectId, value, onChange }: { projectId: string; value: string | null; onChange: (id: string | null) => void }) {
  const { data: areas = [] } = useProgressAreas(projectId);
  const top = areas.find((a) => a.id === value || a.children.some((c) => c.id === value));
  return (
    <div className="grid grid-cols-2 gap-2">
      <select className={INPUT} value={top?.id ?? ""} onChange={(e) => onChange(e.target.value || null)} aria-label="문제 영역">
        <option value="">{areas.length ? "영역 선택" : "영역 없음 (진행보고 설정에서 만든다)"}</option>
        {areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select>
      {top && top.children.length > 0 && (
        <select className={INPUT} value={value !== top.id ? value ?? "" : ""} onChange={(e) => onChange(e.target.value || top.id)} aria-label="세부 영역">
          <option value="">세부 (선택)</option>
          {top.children.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      )}
    </div>
  );
}

export function IssueProgressFields({ projectId, value, onChange }: { projectId: string; value: IssueProgressValue; onChange: (v: IssueProgressValue) => void }) {
  const { data: wbs = [] } = useWbsItems({ projectId, flat: true });
  const set = (p: Partial<IssueProgressValue>) => onChange({ ...value, ...p });
  const setSol = (i: number, p: Partial<Solution>) => set({ solutions: value.solutions.map((s, j) => (j === i ? { ...s, ...p } : s)) });
  // 안 이름은 아직 안 쓴 첫 글자 (회귀: A 를 지우고 추가하면 C 가 두 개가 되어 하나가 저장 때 사라졌다)
  const used = new Set(value.solutions.map((s) => s.key));
  const nextKey = Array.from({ length: 26 }, (_, k) => String.fromCharCode(65 + k)).find((k) => !used.has(k)) ?? String(value.solutions.length + 1);
  return (
    <fieldset className="space-y-3 rounded-lg border border-border dark:border-border-dark p-3">
      <legend className="px-1 text-sm font-semibold text-text dark:text-white">고객 진행보고</legend>
      <div><span className={LABEL}>문제 영역</span><AreaSelect projectId={projectId} value={value.areaId} onChange={(areaId) => set({ areaId })} /></div>
      <div>
        <label className={LABEL} htmlFor="issueImpact">영향</label>
        <input id="issueImpact" className={INPUT} value={value.impact} onChange={(e) => set({ impact: e.target.value })} placeholder="예: 3.5 착수 불가, 시연 범위 축소" />
      </div>
      <div><span className={LABEL}>막힌 작업</span><WbsMultiPicker items={wbs} value={value.blockedWbsIds} onChange={(blockedWbsIds) => set({ blockedWbsIds })} filter={(w) => !w.hasChildren} /></div>
      <div className="space-y-2">
        <span className={LABEL}>해결책 (★ 권장안 선택)</span>
        {value.solutions.map((s, i) => (
          <div key={i} className="grid grid-cols-[3rem_1fr_auto] gap-2 items-start">
            <label className="flex items-center gap-1 pt-2 text-sm" title="권장안">
              <input type="radio" name="recommendedKey" checked={value.recommendedKey === s.key} onChange={() => set({ recommendedKey: s.key })} />{s.key}
            </label>
            <div className="space-y-1">
              <input className={INPUT} value={s.content} onChange={(e) => setSol(i, { content: e.target.value })} placeholder="해결책 내용" />
              <div className="grid grid-cols-3 gap-1">
                <input className={INPUT} value={s.effort ?? ""} onChange={(e) => setSol(i, { effort: e.target.value })} placeholder="추가 공수" />
                <input className={INPUT} value={s.scheduleImpact ?? ""} onChange={(e) => setSol(i, { scheduleImpact: e.target.value })} placeholder="일정 영향" />
                <input className={INPUT} value={s.risk ?? ""} onChange={(e) => setSol(i, { risk: e.target.value })} placeholder="단점 · 위험" />
              </div>
            </div>
            <button type="button" className="pt-2 text-xs text-error" onClick={() => set({ solutions: value.solutions.filter((_, j) => j !== i), recommendedKey: value.recommendedKey === s.key ? null : value.recommendedKey })}>삭제</button>
          </div>
        ))}
        <button type="button" className="text-sm text-primary" onClick={() => set({ solutions: [...value.solutions, { key: nextKey, content: "" }] })}>+ {nextKey}안 추가</button>
      </div>
      <div className="grid grid-cols-2 gap-2 items-end">
        <label className="flex items-center gap-2 text-sm text-text dark:text-white">
          <input type="checkbox" checked={value.needsCustomerDecision} onChange={(e) => set({ needsCustomerDecision: e.target.checked })} />고객사 결정 필요
        </label>
        {value.needsCustomerDecision && (
          <div>
            <label className={LABEL} htmlFor="decisionDue">결정 기한 (필수)</label>
            <input id="decisionDue" type="date" className={INPUT} value={value.decisionDueDate} onChange={(e) => set({ decisionDueDate: e.target.value })} required />
          </div>
        )}
      </div>
      {value.solutions.length > 0 && (
        <div>
          <label className={LABEL} htmlFor="chosenKey">결정된 안</label>
          <select id="chosenKey" className={INPUT} value={value.chosenKey ?? ""} onChange={(e) => set({ chosenKey: e.target.value || null })}>
            <option value="">아직 안 정함</option>
            {value.solutions.map((s) => <option key={s.key} value={s.key}>{s.key}안</option>)}
          </select>
        </div>
      )}
    </fieldset>
  );
}

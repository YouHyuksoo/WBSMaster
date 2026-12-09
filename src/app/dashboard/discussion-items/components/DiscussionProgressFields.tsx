/**
 * @file src/app/dashboard/discussion-items/components/DiscussionProgressFields.tsx
 * @description
 * 협의 입력 폼의 고객 진행보고 칸 — 문제 영역 · 정해야 하는 이유 · 참여 · 근거 회의록 · 관련 작업.
 *
 * 초보자 가이드:
 * 1. 영역 선택은 이슈와 같은 부품(AreaSelect)
 * 2. 회의록은 이 프로젝트 회의록에서 고른다 (서버가 같은 프로젝트인지 검사)
 */

"use client";

import { useWbsItems } from "@/hooks";
import { useMeetingMinutes } from "@/hooks/useMeetingMinutes";
import { WbsMultiPicker } from "@/components/common/WbsMultiPicker";
import { AreaSelect } from "@/app/dashboard/issues/components/IssueProgressFields";

export interface DiscussionProgressValue {
  areaId?: string | null;
  reason?: string;
  participants?: string;
  meetingMinuteId?: string | null;
  relatedWbsIds?: string[];
}

const INPUT = "w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm";
const LABEL = "block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1";

export function DiscussionProgressFields({ projectId, value, onChange }: { projectId: string; value: DiscussionProgressValue; onChange: (p: DiscussionProgressValue) => void }) {
  const { data: wbs = [] } = useWbsItems({ projectId, flat: true });
  const { data: minutes = [] } = useMeetingMinutes({ projectId });
  return (
    <fieldset className="space-y-3 rounded-lg border border-slate-200 dark:border-slate-700 p-3">
      <legend className="px-1 text-sm font-semibold text-slate-700 dark:text-slate-300">고객 진행보고</legend>
      <div><span className={LABEL}>문제 영역</span><AreaSelect projectId={projectId} value={value.areaId ?? null} onChange={(areaId) => onChange({ areaId })} /></div>
      <div>
        <label className={LABEL} htmlFor="discReason">정해야 하는 이유</label>
        <input id="discReason" className={INPUT} value={value.reason ?? ""} onChange={(e) => onChange({ reason: e.target.value })} placeholder="예: 시연 범위 확정이 있어야 3.5 착수" />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className={LABEL} htmlFor="discParticipants">참여</label>
          <input id="discParticipants" className={INPUT} value={value.participants ?? ""} onChange={(e) => onChange({ participants: e.target.value })} placeholder="예: 고객 생산팀, 우리 PM" />
        </div>
        <div>
          <label className={LABEL} htmlFor="discMinute">근거 회의록</label>
          <select id="discMinute" className={INPUT} value={value.meetingMinuteId ?? ""} onChange={(e) => onChange({ meetingMinuteId: e.target.value || null })}>
            <option value="">선택 안 함</option>
            {minutes.map((m: { id: string; title?: string; code?: string }) => <option key={m.id} value={m.id}>{m.code ? `${m.code} ` : ""}{m.title}</option>)}
          </select>
        </div>
      </div>
      <div><span className={LABEL}>관련 작업</span><WbsMultiPicker items={wbs} value={value.relatedWbsIds ?? []} onChange={(relatedWbsIds) => onChange({ relatedWbsIds })} /></div>
    </fieldset>
  );
}

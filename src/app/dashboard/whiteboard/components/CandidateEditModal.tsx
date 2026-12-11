/**
 * @file src/app/dashboard/whiteboard/components/CandidateEditModal.tsx
 * @description 분류 후보 고치기 창: 유형을 바꾸고 그 유형의 등록 필드를 채운다.
 * 초보자 가이드:
 * - 필드 목록은 FIELD_SPECS(서버 검사와 같은 표)를 따른다. 필수는 * 표시.
 * - 협의요청 선택지는 2개 이상 (협의요청 등록 규칙). 날짜는 YYYY-MM-DD.
 * - 유형을 바꾸면 새 유형에 없는 필드는 저장할 때 서버가 버린다.
 * - 회의록은 내용 항목(내용 · 담당자 · 일정)을 줄 단위로 고친다. 내용이 1줄 이상 있어야 승인된다.
 */
"use client";

import { useState } from "react";
import { Button, Modal } from "@/components/ui";
import { CANDIDATE_TYPES, DISCUSSION_STAGES, FIELD_LABELS, FIELD_SPECS, PRIORITIES, type CandidateType } from "@/lib/whiteboard/candidate-schema";
import { TYPE_STYLE, type CandidateView } from "../types";

const STAGE_LABEL: Record<string, string> = { ANALYSIS: "분석", DESIGN: "설계", IMPLEMENTATION: "구현", TESTING: "테스트", OPERATION: "운영" };
const PRIORITY_LABEL: Record<string, string> = { LOW: "낮음", MEDIUM: "보통", HIGH: "높음" };
const DATE_KEYS = new Set(["requestDate", "targetDate", "dueDate", "startDate", "meetingDate"]);
const TIME_KEYS = new Set(["startTime", "endTime"]);
const LONG_KEYS = new Set(["content", "description", "attendees", "remarks"]);
const FIELD = "w-full px-3 py-2 rounded-lg bg-surface dark:bg-background-dark border border-border dark:border-border-dark text-sm text-text dark:text-white";

type Option = { label: string; description?: string };
type MinuteItem = { content: string; assignee?: string; dueDate?: string };

interface Props {
  candidate: CandidateView;
  saving: boolean;
  onClose: () => void;
  onSave: (patch: { type: CandidateType; title: string; fields: Record<string, unknown> }) => void;
}

export function CandidateEditModal({ candidate, saving, onClose, onSave }: Props) {
  const [type, setType] = useState<CandidateType>(candidate.type);
  const [title, setTitle] = useState(candidate.title);
  const [fields, setFields] = useState<Record<string, unknown>>({ ...candidate.fields });
  const spec = FIELD_SPECS[type];
  const keys = [...spec.required, ...spec.optional];
  const set = (k: string, v: unknown) => setFields((f) => ({ ...f, [k]: v }));
  const options = (Array.isArray(fields.options) ? fields.options : []) as Option[];

  const input = (k: string) => {
    const v = fields[k];
    if (k === "stage") {
      return <select aria-label={FIELD_LABELS[k]} className={FIELD} value={String(v ?? "")} onChange={(e) => set(k, e.target.value)}>
        <option value="">선택</option>{DISCUSSION_STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}
      </select>;
    }
    if (k === "priority") {
      return <select aria-label={FIELD_LABELS[k]} className={FIELD} value={String(v ?? "")} onChange={(e) => set(k, e.target.value)}>
        <option value="">선택 안 함</option>{PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}
      </select>;
    }
    if (k === "options") {
      const list = options.length ? options : [{ label: "" }, { label: "" }];
      const update = (i: number, patch: Partial<Option>) => set("options", list.map((o, j) => (j === i ? { ...o, ...patch } : o)));
      return <div className="space-y-2">
        {list.map((o, i) => (
          <div key={i} className="flex gap-2">
            <input aria-label={`선택지 ${i + 1}`} className={FIELD} placeholder={`${String.fromCharCode(65 + i)}안`} value={o.label ?? ""} onChange={(e) => update(i, { label: e.target.value })} />
            <input aria-label={`선택지 ${i + 1} 설명`} className={FIELD} placeholder="설명" value={o.description ?? ""} onChange={(e) => update(i, { description: e.target.value })} />
          </div>
        ))}
        <button type="button" className="text-xs text-primary hover:underline" onClick={() => set("options", [...list, { label: "" }])}>선택지 추가</button>
      </div>;
    }
    if (k === "items") {
      const list = (Array.isArray(v) && v.length ? v : [{ content: "" }]) as MinuteItem[];
      const update = (i: number, patch: Partial<MinuteItem>) => set("items", list.map((o, j) => (j === i ? { ...o, ...patch } : o)));
      return <div className="space-y-2">
        {list.map((o, i) => (
          <div key={i} className="grid grid-cols-[1fr_8rem_7rem_auto] gap-2">
            <textarea aria-label={`항목 ${i + 1} 내용`} className={`${FIELD} min-h-10 field-sizing-content`} value={o.content ?? ""} onChange={(e) => update(i, { content: e.target.value })} />
            <input aria-label={`항목 ${i + 1} 담당자`} className={FIELD} placeholder="담당자" value={o.assignee ?? ""} onChange={(e) => update(i, { assignee: e.target.value })} />
            <input aria-label={`항목 ${i + 1} 일정`} className={FIELD} placeholder="일정" value={o.dueDate ?? ""} onChange={(e) => update(i, { dueDate: e.target.value })} />
            <button type="button" aria-label={`항목 ${i + 1} 빼기`} className="text-xs text-text-secondary hover:text-red-500" onClick={() => set("items", list.filter((_, j) => j !== i))}>빼기</button>
          </div>
        ))}
        <button type="button" className="text-xs text-primary hover:underline" onClick={() => set("items", [...list, { content: "" }])}>항목 추가</button>
      </div>;
    }
    if (LONG_KEYS.has(k)) {
      return <textarea aria-label={FIELD_LABELS[k]} className={`${FIELD} min-h-24 field-sizing-content`} value={String(v ?? "")} onChange={(e) => set(k, e.target.value)} />;
    }
    return <input aria-label={FIELD_LABELS[k]} type={DATE_KEYS.has(k) ? "date" : TIME_KEYS.has(k) ? "time" : "text"} className={FIELD} value={String(v ?? "")} onChange={(e) => set(k, e.target.value)} />;
  };

  return (
    <Modal isOpen onClose={onClose} title="후보 고치기" size="lg">
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <label className="text-sm">
            <span className="mb-1 block text-text-secondary">유형</span>
            <select aria-label="유형" className={FIELD} value={type} onChange={(e) => setType(e.target.value as CandidateType)}>
              {CANDIDATE_TYPES.map((t) => <option key={t} value={t}>{TYPE_STYLE[t].label}</option>)}
            </select>
          </label>
          <label className="col-span-2 text-sm">
            <span className="mb-1 block text-text-secondary">목록 제목</span>
            <input aria-label="목록 제목" className={FIELD} value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
        </div>
        {type === "NONE" && <p className="text-sm text-text-secondary">기타는 등록하지 않고 근거로만 남깁니다.</p>}
        {keys.map((k) => (
          <div key={k} className="text-sm">
            <span className="mb-1 block text-text-secondary">{FIELD_LABELS[k] ?? k}{spec.required.includes(k) && <span className="text-red-500"> *</span>}</span>
            {input(k)}
          </div>
        ))}
        <div className="flex justify-end gap-2 border-t border-border dark:border-border-dark pt-3">
          <Button variant="ghost" onClick={onClose}>취소</Button>
          <Button variant="primary" disabled={saving} onClick={() => onSave({ type, title, fields })}>{saving ? "저장 중…" : "저장"}</Button>
        </div>
      </div>
    </Modal>
  );
}

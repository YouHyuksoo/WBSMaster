/**
 * @file src/lib/whiteboard/candidate-schema.ts
 * @description 화이트보드 분류 후보의 유형 · 유형별 등록 필드 · AI 응답 검사입니다 (DB 를 부르지 않는 순수 함수).
 * 초보자 가이드:
 * - CandidateType: 요구사항(REQUIREMENT) · 이슈사항(FIELD_ISSUE) · 협의요청(DISCUSSION) · TASK · 회의록(MEETING_MINUTE) · 기타(NONE).
 * - 회의록은 문서 한 장 + 내용 항목 여러 줄(items: [{content, assignee, dueDate}])이다. 항목이 1줄 이상이어야 승인된다.
 * - FIELD_SPECS: 유형별 필수 · 선택 필드. 협의요청은 등록 서비스가 선택지 2개 이상을 요구해 options 도 필수다.
 * - parseCandidates: AI 응답(JSON, 코드블록 허용)을 읽어 틀린 후보만 버리고 나머지를 돌려준다.
 * - missingFields: 승인 전에 채워야 할 필드 목록 (화면 승인 버튼 · 서버 승인이 같이 쓴다).
 */

export type CandidateType = "REQUIREMENT" | "FIELD_ISSUE" | "DISCUSSION" | "TASK" | "MEETING_MINUTE" | "NONE";
export const CANDIDATE_TYPES: CandidateType[] = ["REQUIREMENT", "FIELD_ISSUE", "DISCUSSION", "TASK", "MEETING_MINUTE", "NONE"];

export const DISCUSSION_STAGES = ["ANALYSIS", "DESIGN", "IMPLEMENTATION", "TESTING", "OPERATION"] as const;
export const PRIORITIES = ["LOW", "MEDIUM", "HIGH"] as const;

export interface FieldSpec { required: string[]; optional: string[]; label: string }

export const FIELD_SPECS: Record<CandidateType, FieldSpec> = {
  REQUIREMENT: { label: "요구사항", required: ["functionName", "content"], optional: ["category", "requester", "requestDate", "toBeCode"] },
  FIELD_ISSUE: { label: "이슈사항", required: ["title"], optional: ["description", "category", "issuer", "assignee", "targetDate", "requirementCode"] },
  DISCUSSION: { label: "협의요청", required: ["title", "stage", "options"], optional: ["description", "priority", "requesterName", "dueDate"] },
  TASK: { label: "TASK", required: ["title"], optional: ["description", "assigneeName", "priority", "startDate", "dueDate"] },
  MEETING_MINUTE: { label: "회의록", required: ["title", "meetingDate", "items"], optional: ["startTime", "endTime", "location", "author", "attendees", "remarks"] },
  NONE: { label: "기타", required: [], optional: [] },
};

/** 화면에 보일 필드 이름 */
export const FIELD_LABELS: Record<string, string> = {
  functionName: "기능명", content: "요구 내용", category: "업무구분", requester: "요청자", requestDate: "요청일", toBeCode: "To-Be 관리번호",
  title: "제목", description: "설명", issuer: "이슈어", assignee: "담당자", targetDate: "목표일", requirementCode: "요구사항 번호",
  stage: "발생 단계", options: "선택지", priority: "우선순위", requesterName: "요청자", dueDate: "기한", assigneeName: "담당자", startDate: "시작일",
  meetingDate: "회의 일자", startTime: "시작 시간", endTime: "종료 시간", location: "장소", author: "작성자", attendees: "참석자", remarks: "비고", items: "회의 내용 항목",
};

export interface CandidateSource { pieceId: string; quote?: string }
export interface ParsedCandidate {
  type: CandidateType;
  title: string;
  fields: Record<string, unknown>;
  reason?: string;
  sources: CandidateSource[];
}

/** 유형의 허용 필드만 남긴다 (유형을 바꿀 때도 쓴다) */
export function pickFields(type: CandidateType, fields: Record<string, unknown>): Record<string, unknown> {
  const spec = FIELD_SPECS[type];
  const allowed = new Set([...spec.required, ...spec.optional]);
  return Object.fromEntries(Object.entries(fields ?? {}).filter(([k, v]) => allowed.has(k) && v !== null && v !== undefined && v !== ""));
}

const filled = (v: unknown) => (typeof v === "string" ? v.trim() !== "" : v !== null && v !== undefined);

export function missingFields(type: CandidateType, fields: Record<string, unknown>): string[] {
  return FIELD_SPECS[type].required.filter((k) => {
    const v = fields?.[k];
    if (k === "options") return !Array.isArray(v) || v.filter((o) => filled((o as { label?: unknown })?.label)).length < 2;
    if (k === "stage") return !DISCUSSION_STAGES.includes(v as (typeof DISCUSSION_STAGES)[number]);
    if (k === "items") return !Array.isArray(v) || !v.some((i) => filled((i as { content?: unknown })?.content));
    if (k === "meetingDate") return typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v.trim()) || Number.isNaN(new Date(v.trim()).getTime());
    return !filled(v);
  });
}

function extractJson(raw: string): unknown {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1] : raw;
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("no json");
  return JSON.parse(body.slice(start, end + 1));
}

export function parseCandidates(raw: string, allowedPieceIds: string[]): { candidates: ParsedCandidate[]; dropped: { index: number; reason: string }[] } {
  let data: unknown;
  try {
    data = extractJson(raw);
  } catch {
    return { candidates: [], dropped: [{ index: -1, reason: "AI 응답을 읽지 못함" }] };
  }
  const list = (data as { candidates?: unknown })?.candidates;
  if (!Array.isArray(list)) return { candidates: [], dropped: [{ index: -1, reason: "AI 응답을 읽지 못함" }] };
  const allowed = new Set(allowedPieceIds);
  const candidates: ParsedCandidate[] = [];
  const dropped: { index: number; reason: string }[] = [];
  list.forEach((item, index) => {
    if (!item || typeof item !== "object") return dropped.push({ index, reason: "후보 모양이 아님" });
    const c = item as { type?: unknown; title?: unknown; fields?: unknown; reason?: unknown; sources?: unknown };
    if (!CANDIDATE_TYPES.includes(c.type as CandidateType)) return dropped.push({ index, reason: `모르는 유형: ${String(c.type)}` });
    const sources = Array.isArray(c.sources)
      ? c.sources.map((s) => ({ pieceId: String((s as CandidateSource)?.pieceId ?? ""), quote: typeof (s as CandidateSource)?.quote === "string" ? (s as CandidateSource).quote : undefined }))
      : [];
    if (!sources.length || sources.some((s) => !allowed.has(s.pieceId))) return dropped.push({ index, reason: "근거 조각이 선택 범위 밖" });
    const type = c.type as CandidateType;
    const fields = pickFields(type, (c.fields && typeof c.fields === "object" ? c.fields : {}) as Record<string, unknown>);
    const title = (typeof c.title === "string" && c.title.trim()) || String(fields.title ?? fields.functionName ?? "").trim() || "(제목 없음)";
    const unique = [...new Map(sources.map((s) => [s.pieceId, s.quote ? s : { pieceId: s.pieceId }])).values()];
    candidates.push({ type, title: title.slice(0, 200), fields, ...(typeof c.reason === "string" ? { reason: c.reason } : {}), sources: unique });
  });
  return { candidates, dropped };
}

/**
 * @file src/lib/whiteboard/prompt.ts
 * @description 화이트보드 AI 분류 프롬프트를 만듭니다.
 * 초보자 가이드:
 * - system: 분류 유형 · 유형별 필드 · 응답 JSON 형식 · 규칙 (같은 일은 한 후보로 합치고, 근거 조각 id 를 꼭 단다).
 * - user: 오늘 날짜 · 프로젝트 멤버 이름 · 조각들. 조각마다 [piece:<id>] 머리줄을 붙여 AI 가 근거 id 를 그대로 쓰게 한다.
 * - 그림은 글이 아니라 그림 입력으로 따로 보내고, 글에는 "[그림 piece:<id>]" 자리표시만 둔다.
 */
import { DISCUSSION_STAGES, FIELD_LABELS, FIELD_SPECS, type CandidateType } from "./candidate-schema";

export interface PromptPiece {
  id: string;
  kind: string;
  title: string | null;
  text: string | null;
  fileName: string | null;
  createdByName: string | null;
  createdAt: Date;
  imageSent?: boolean;
}

const TYPE_GUIDE: Record<CandidateType, string> = {
  REQUIREMENT: "고객 · 현업이 시스템에 바라는 기능이나 바꿔 달라는 요구",
  FIELD_ISSUE: "현장에서 생긴 문제 · 오류 · 장애 · 불편 (해결해야 할 일)",
  DISCUSSION: "결정이 필요해 고객과 협의해야 하는 주제 (선택지가 있는 것)",
  TASK: "담당자가 해야 할 구체적인 할 일 (기한 · 담당자가 보이면 TASK)",
  MEETING_MINUTE: "회의 기록 한 건 (회의 일시 · 참석자 · 논의 내용이 보이는 회의 메모 · 회의 문서일 때만)",
  NONE: "위 어디에도 맞지 않는 참고 내용 (등록하지 않고 근거로만 남김)",
};

export function buildClassifyPrompt(pieces: PromptPiece[], ctx: { members: string[]; today: string }): { system: string; user: string } {
  const types = (Object.keys(FIELD_SPECS) as CandidateType[]).map((t) => {
    const s = FIELD_SPECS[t];
    const f = (keys: string[]) => keys.map((k) => `${k}(${FIELD_LABELS[k] ?? k})`).join(", ") || "없음";
    return `- ${t} — ${s.label}: ${TYPE_GUIDE[t]}\n  필수: ${f(s.required)} / 선택: ${f(s.optional)}`;
  }).join("\n");

  const system = `너는 MES 구축 프로젝트의 PM 보조다. 회의 내용 · 메신저 대화 · 캡처 그림 · 문서 같은 원재료 조각을 읽고
요구사항 · 이슈사항 · 협의요청 · TASK · 회의록 등록 후보로 분류한다. 등록은 사람이 승인한 뒤에 한다.

## 유형과 필드
${types}

## 규칙
1. 같은 일을 말하는 조각(예: 대화와 그 화면 캡처)은 후보 하나로 합친다. 한 조각에 여러 일이 있으면 후보를 나눈다.
2. 모든 후보에 sources 를 단다. pieceId 는 아래 조각 머리줄의 id 를 그대로 쓰고, quote 는 근거 문장을 100자 이내로 옮긴다.
3. 원문에 없는 사실을 지어내지 않는다. 모르는 필드는 비운다.
4. 날짜는 YYYY-MM-DD. "다음 주 금요일" 같은 말은 오늘 날짜 기준으로 바꾼다.
5. DISCUSSION 의 stage 는 ${DISCUSSION_STAGES.join(" · ")} 중 하나, options 는 [{"label","description"}] 2개 이상 (원문에서 나온 선택지).
6. priority 는 LOW · MEDIUM · HIGH 중 하나. TASK 의 assigneeName 은 프로젝트 멤버 이름과 같을 때만 쓴다.
7. title 은 목록에서 알아볼 한 줄 (40자 이내). reason 은 그 유형으로 본 이유 한 줄.
8. 회의 메모 · 회의 문서(일시 · 참석자 · 논의가 보이는 것)는 회의 전체를 MEETING_MINUTE 후보 하나로 만들고,
   그 회의에서 나온 이슈 · 요구사항 · 협의 · 할 일은 각각 따로 후보로도 만든다 (둘 다 같은 조각을 근거로 단다).
   메신저 대화 · 캡처처럼 회의 기록이 아닌 조각으로는 MEETING_MINUTE 를 만들지 않는다.
   MEETING_MINUTE 의 items 는 [{"content","assignee","dueDate"}] 를 논의 순서대로 (dueDate 는 원문 그대로 "12/15" 같은 글).
   title 은 회의 목적, meetingDate 는 YYYY-MM-DD (모르면 비움), startTime · endTime 은 HH:mm, attendees 는 참석자 이름을 줄바꿈으로.
9. 한국어로 쓴다.

## 응답 형식 (JSON 하나만, 다른 글 없이)
{"candidates":[{"type":"FIELD_ISSUE","title":"...","fields":{...},"reason":"...","sources":[{"pieceId":"...","quote":"..."}]}]}`;

  const body = pieces.map((p) => {
    const head = `[piece:${p.id}] (${p.kind === "IMAGE" ? "그림" : p.kind === "FILE" ? `문서 ${p.fileName ?? ""}` : "글"}, 넣은 사람 ${p.createdByName ?? "?"}, ${p.createdAt.toISOString().slice(0, 16).replace("T", " ")})${p.title ? ` 제목: ${p.title}` : ""}`;
    if (p.kind === "IMAGE") return `${head}\n${p.imageSent ? `(첨부한 그림 중 "piece:${p.id}" 를 보라)` : "(그림을 보내지 못했다. 제목만 참고)"}`;
    return `${head}\n${p.text ?? ""}`;
  }).join("\n\n---\n\n");

  const user = `오늘: ${ctx.today}
프로젝트 멤버: ${ctx.members.join(", ") || "(없음)"}

아래 조각을 분류해 JSON 으로 답하라.

${body}`;
  return { system, user };
}

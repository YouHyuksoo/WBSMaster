/**
 * @file src/lib/whiteboard/candidate-schema.test.ts
 * @description AI 분류 응답 검사 테스트입니다.
 * 초보자 가이드: 틀린 후보만 버리고 나머지는 살린다. 근거가 선택 범위 밖이면 그 후보는 버린다.
 */
import { describe, expect, it } from "vitest";
import { missingFields, parseCandidates } from "./candidate-schema";

const ok = {
  candidates: [
    { type: "FIELD_ISSUE", title: "라벨 LOT 미출력", fields: { title: "라벨 LOT 미출력", description: "출하 라벨", junk: 1 }, reason: "오류 신고", sources: [{ pieceId: "p1", quote: "LOT 번호가 안 찍혀요" }] },
    { type: "TASK", title: "라벨 수정", fields: { title: "라벨 수정", dueDate: "2026-12-17" }, sources: [{ pieceId: "p2" }] },
  ],
};

describe("parseCandidates", () => {
  it("코드블록으로 감싼 정상 응답에서 후보 2건, 허용 밖 필드는 버린다", () => {
    const r = parseCandidates("설명\n```json\n" + JSON.stringify(ok) + "\n```", ["p1", "p2"]);
    expect(r.dropped).toEqual([]);
    expect(r.candidates).toHaveLength(2);
    expect(r.candidates[0].fields).toEqual({ title: "라벨 LOT 미출력", description: "출하 라벨" });
    expect(r.candidates[0].sources).toEqual([{ pieceId: "p1", quote: "LOT 번호가 안 찍혀요" }]);
  });

  it("근거가 선택 범위 밖이면 그 후보만 버린다", () => {
    const r = parseCandidates(JSON.stringify(ok), ["p1"]);
    expect(r.candidates.map((c) => c.type)).toEqual(["FIELD_ISSUE"]);
    expect(r.dropped).toEqual([{ index: 1, reason: "근거 조각이 선택 범위 밖" }]);
  });

  it("모르는 유형은 버린다", () => {
    const r = parseCandidates(JSON.stringify({ candidates: [{ type: "MEETING", title: "x", fields: {}, sources: [{ pieceId: "p1" }] }] }), ["p1"]);
    expect(r.candidates).toEqual([]);
    expect(r.dropped[0].reason).toMatch(/유형/);
  });

  it("후보 목록에 null 이 섞여도 그 항목만 버리고 나머지는 살린다", () => {
    const r = parseCandidates(JSON.stringify({ candidates: [null, { type: "TASK", title: "T", fields: { title: "T" }, sources: [{ pieceId: "p1" }] }] }), ["p1"]);
    expect(r.candidates.map((c) => c.title)).toEqual(["T"]);
    expect(r.dropped).toEqual([{ index: 0, reason: "후보 모양이 아님" }]);
  });

  it("JSON 이 아니면 후보 0 · 버림 1", () => {
    const r = parseCandidates("죄송합니다. 분류할 수 없습니다.", ["p1"]);
    expect(r.candidates).toEqual([]);
    expect(r.dropped).toEqual([{ index: -1, reason: "AI 응답을 읽지 못함" }]);
  });
});

describe("missingFields", () => {
  it("협의요청은 선택지가 2개 이상이어야 한다", () => {
    expect(missingFields("DISCUSSION", { title: "x", stage: "DESIGN", options: [{ label: "A" }] })).toEqual(["options"]);
    expect(missingFields("DISCUSSION", { title: "x", stage: "DESIGN", options: [{ label: "A" }, { label: "B" }] })).toEqual([]);
  });
  it("협의요청 단계는 정해진 값만", () => {
    expect(missingFields("DISCUSSION", { title: "x", stage: "기획", options: [{ label: "A" }, { label: "B" }] })).toEqual(["stage"]);
  });
  it("회의록은 목적 · 일자(YYYY-MM-DD) · 내용 항목 1줄 이상이 필수", () => {
    expect(missingFields("MEETING_MINUTE", { title: "주간회의", meetingDate: "2026-12-10", items: [{ content: "라벨 수정" }] })).toEqual([]);
    expect(missingFields("MEETING_MINUTE", { title: "주간회의", meetingDate: "12/10", items: [{ content: "" }] })).toEqual(["meetingDate", "items"]);
  });

  it("요구사항은 기능명 · 내용이 필수, 기타는 필수 없음", () => {
    expect(missingFields("REQUIREMENT", { functionName: "  " })).toEqual(["functionName", "content"]);
    expect(missingFields("NONE", {})).toEqual([]);
  });
});

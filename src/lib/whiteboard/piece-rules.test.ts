/**
 * @file src/lib/whiteboard/piece-rules.test.ts
 * @description 화이트보드 조각 권한 · 상태 규칙 테스트입니다.
 * 초보자 가이드:
 * - 보관은 누구나, 완전 삭제는 넣은 사람 · ADMIN 이고 근거로 안 쓰인 조각만, 고치기는 넣은 사람이고 등록 근거가 되기 전까지만.
 * - 상태: 후보 없음 → NEW, 처리 안 된 후보 → CANDIDATE, 등록된 후보 → REGISTERED, 나머지 → DONE.
 */
import { describe, expect, it } from "vitest";
import { piecePermissions, pieceStatus } from "./piece-rules";

const mine = { createdById: "u1" };
const me = { id: "u1", role: "USER" };
const other = { id: "u2", role: "USER" };
const admin = { id: "a1", role: "ADMIN" };
const unused = { usedAsEvidence: false, usedByApproved: false };

describe("piecePermissions", () => {
  it("남이 넣은 조각은 지우거나 고칠 수 없지만 보관은 할 수 있다", () => {
    expect(piecePermissions(mine, other, unused)).toEqual({ canArchive: true, canDelete: false, canEdit: false });
  });
  it("ADMIN 은 근거로 안 쓰인 조각을 지울 수 있다", () => {
    expect(piecePermissions(mine, admin, unused).canDelete).toBe(true);
  });
  it("근거로 쓰인 조각은 본인도 지울 수 없다", () => {
    expect(piecePermissions(mine, me, { usedAsEvidence: true, usedByApproved: false }).canDelete).toBe(false);
  });
  it("등록된 후보의 근거면 본인도 고칠 수 없다", () => {
    expect(piecePermissions(mine, me, { usedAsEvidence: true, usedByApproved: true }).canEdit).toBe(false);
    expect(piecePermissions(mine, me, { usedAsEvidence: true, usedByApproved: false }).canEdit).toBe(true);
  });
});

describe("pieceStatus", () => {
  it.each([
    [[{ status: "APPROVED" }, { status: "PENDING" }], "CANDIDATE"],
    [[{ status: "APPROVING" }], "CANDIDATE"],
    [[{ status: "APPROVED" }, { status: "DISCARDED" }], "REGISTERED"],
    [[{ status: "DISCARDED" }], "DONE"],
    [[], "NEW"],
  ])("%j → %s", (cands, expected) => {
    expect(pieceStatus(cands)).toBe(expected);
  });
});

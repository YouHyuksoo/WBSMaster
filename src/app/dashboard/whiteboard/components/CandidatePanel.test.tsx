/**
 * @file src/app/dashboard/whiteboard/components/CandidatePanel.test.tsx
 * @description 분류 후보 묶음 테스트입니다.
 * 초보자 가이드: [전체 승인]은 그 묶음만, 필수가 빠진 후보는 승인 버튼이 꺼지고 누락 이름이 보인다.
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { CandidatePanel } from "./CandidatePanel";
import type { RunView } from "@/lib/whiteboard/client";

const cand = (id: string, runId: string, over: Partial<RunView["candidates"][number]> = {}): RunView["candidates"][number] => ({
  id, runId, type: "FIELD_ISSUE", title: "후보 " + id, fields: { title: "후보 " + id }, reason: null, status: "PENDING", stalled: false, discardReason: null,
  imageUnread: false, similar: [], entityType: null, entityId: null, entityCode: null, decidedAt: null,
  evidence: [{ pieceId: "p1", quote: null, kind: "TEXT", label: "메신저" }], ...over,
});
const run = (id: string, name: string, candidates: RunView["candidates"]): RunView => ({
  id, pieceIds: ["p1"], model: "AI", notes: [], requestedById: "u-" + name, requestedByName: name,
  startedAt: new Date("2026-12-11T05:30:00Z"), completedAt: new Date("2026-12-11T05:31:00Z"), status: "DONE", error: null, candidates,
});

function setup() {
  const handlers = { onApproveAll: vi.fn(), onApprove: vi.fn(), onEdit: vi.fn(), onDiscard: vi.fn(), onConfirmNone: vi.fn(), onFocusPiece: vi.fn(), onToggleMine: vi.fn() };
  render(
    <CandidatePanel
      runs={[
        run("r1", "유혁수", [cand("c1", "r1"), cand("c2", "r1", { type: "DISCUSSION", title: "실사 일정", fields: { title: "실사 일정", stage: "DESIGN" } })]),
        run("r2", "김재욱", [cand("c3", "r2")]),
      ]}
      mine={false}
      busyIds={[]}
      {...handlers}
    />
  );
  return handlers;
}

describe("CandidatePanel", () => {
  it("첫 묶음의 [전체 승인]은 그 묶음 id 로만 부른다", () => {
    const h = setup();
    const group = screen.getByRole("region", { name: /유혁수/ });
    fireEvent.click(within(group).getByRole("button", { name: /전체 승인/ }));
    expect(h.onApproveAll).toHaveBeenCalledTimes(1);
    expect(h.onApproveAll).toHaveBeenCalledWith("r1");
  });

  it("필수가 빠진 후보는 승인 버튼이 꺼지고 누락 이름을 보여 준다", () => {
    setup();
    const card = screen.getByRole("article", { name: /실사 일정/ });
    const btn = within(card).getByRole("button", { name: "승인" }) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    expect(within(card).getByText(/누락: 선택지/)).toBeTruthy();
  });
});

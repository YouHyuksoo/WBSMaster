/**
 * @file src/app/dashboard/weekly-report/result-state.test.tsx
 * @description 주간보고 전주 실적의 상태가 선택한 대로 유지되고 "미착수"가 나오지 않는지 검사합니다.
 * 초보자 가이드:
 * - 회귀: 진행률을 적지 않은 실적(0%)이 취합 보고서에서 "미착수"로, AI 분석에서 "0%"로 나왔다
 * - 실적에 올린 업무는 이미 시작한 것이다. 차주 계획은 "예정"이다
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { WeeklyReportItem } from "@/lib/api";
import { formatResultState, getResultState } from "./constants";
import { ReportItemRow } from "./components/ReportItemRow";
import { ItemModal } from "./components/ItemModal";
import { mapProgressToStatus, SUMMARY_STATUS_CONFIG } from "./summary/types";

const item = (progress: number, isCompleted = false) =>
  ({ id: "i1", type: "PREVIOUS_RESULT", category: "ANALYSIS", title: "소스 분석", description: null, targetDate: null, remarks: null, isAdditional: false, isCompleted, progress, order: 0 }) as unknown as WeeklyReportItem;

describe("주간보고 실적 상태", () => {
  it("진행률 0 도 진행중이고, 100% 이거나 완료 표시면 완료다", () => {
    expect([item(0), item(60), item(100), item(0, true)].map(getResultState)).toEqual(["IN_PROGRESS", "ADVANCED", "COMPLETED", "COMPLETED"]);
    expect([item(0), item(60), item(100)].map(formatResultState)).toEqual(["진행중", "진척 60%", "완료"]);
  });

  it("취합 보고서에 미착수 상태가 없다 (계획은 예정)", () => {
    expect(mapProgressToStatus(false, 0)).toBe("IN_PROGRESS");
    const labels = Object.values(SUMMARY_STATUS_CONFIG).map((c) => c.label);
    expect(labels).not.toContain("미착수");
    expect(labels).toContain("예정");
  });

  it("항목 줄: 상태 칩을 누르면 진행중 ↔ 완료", () => {
    const onToggle = vi.fn();
    const props = { onEdit: vi.fn(), onDelete: vi.fn(), onToggleComplete: onToggle };
    const { rerender } = render(<ReportItemRow item={item(0)} {...props} />);
    expect(screen.queryByText("0%")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /진행중/ }));
    expect(onToggle).toHaveBeenLastCalledWith(true);
    rerender(<ReportItemRow item={item(100)} {...props} />);
    fireEvent.click(screen.getByRole("button", { name: /완료/ }));
    expect(onToggle).toHaveBeenLastCalledWith(false);
    expect(props.onEdit).not.toHaveBeenCalled();
  });

  it.each([["진행중", "IN_PROGRESS"], ["진척", "ADVANCED"], ["연기", "POSTPONED"], ["지연", "DELAYED"], ["보류", "HOLD"]])("%s 선택 시 기존 진척률을 유지", async (name, resultState) => {
    const onSave = vi.fn();
    render(<ItemModal isOpen item={item(60)} onClose={vi.fn()} onSave={onSave} />);
    fireEvent.click(screen.getByRole("radio", { name }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "수정" })); });
    expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ resultState, progress: 60 }));
  });

  it("입력 창: 상태는 선택한 대로 유지되고 진행률과 함께 움직인다", async () => {
    const onSave = vi.fn();
    render(<ItemModal isOpen item={item(60)} onClose={vi.fn()} onSave={onSave} />);
    expect(screen.getAllByRole("radio")).toHaveLength(6);
    fireEvent.click(screen.getByRole("radio", { name: "완료" }));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "수정" })); });
    expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ isCompleted: true, progress: 100 }));
  });

  it("AI 취합 분석에 0% · 미착수로 넘기지 않는다", () => {
    const src = readFileSync(join(process.cwd(), "src/app/api/weekly-summaries/[id]/analyze/route.ts"), "utf8");
    expect(src).toContain("formatResultState(item)");
    expect(src).not.toContain("진행률: ${item.progress}");
  });
});

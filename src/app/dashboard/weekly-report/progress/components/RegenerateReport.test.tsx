/**
 * @file src/app/dashboard/weekly-report/progress/components/RegenerateReport.test.tsx
 * @description 재생성 범위 선택과 저장 버튼 동작을 검사한다.
 * 초보자 가이드:
 * 1. 보고서 API만 대체하고 실제 훅과 모달로 미리보기와 저장을 구분한다.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { RegenerateReport } from "./RegenerateReport";

const calls = vi.hoisted(() => ({ api: vi.fn(), success: vi.fn() }));
vi.mock("@/lib/api", () => ({ api: { progressReport: { regenerate: calls.api } } }));
vi.mock("@/components/ui", async () => {
  const ui = await vi.importActual<typeof import("@/components/ui")>("@/components/ui");
  return { ...ui, useToast: () => ({ success: calls.success }) };
});

afterEach(() => { cleanup(); vi.clearAllMocks(); });

function openDialog() {
  calls.api.mockImplementation(async (_, { mode }) => ({
    dates: ["고객 시연 12/11 → 12/23"], revision: mode, newVersion: 3,
    actuals: mode === "actuals" ? ["설비 TAG 협의 100% → 48%"] : [],
  }));
  render(<QueryClientProvider client={new QueryClient()}>
    <RegenerateReport projectId="p1" week={7} confirmedAt="saved" disabled={false} />
  </QueryClientProvider>);
  fireEvent.click(screen.getByRole("button", { name: "재생성" }));
}
it("일정만 반영이 기본이고 변경 사유가 있어야 저장한다", async () => {
  openDialog();
  await screen.findByText("고객 시연 12/11 → 12/23");
  expect((screen.getByLabelText(/일정만 반영/) as HTMLInputElement).checked).toBe(true);
  const save = screen.getAllByRole("button", { name: "재생성" })[1] as HTMLButtonElement;
  expect(save.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText(/계획 변경 사유/), { target: { value: "시연일 조정" } });
  fireEvent.click(save);
  await waitFor(() => expect(calls.success).toHaveBeenCalled());
  expect(calls.api).toHaveBeenCalledTimes(2);
  expect(calls.api).toHaveBeenCalledWith("p1", { mode: "schedule", revision: "schedule", confirmedAt: "saved", week: 7, reason: "시연일 조정" });
});
it("실적도 선택하면 변경 전후가 보이고 취소하면 쓰지 않는다", async () => {
  openDialog();
  await screen.findByText("고객 시연 12/11 → 12/23");
  fireEvent.click(screen.getByLabelText(/현재 WBS 실적/));
  await screen.findByText("설비 TAG 협의 100% → 48%");
  fireEvent.click(screen.getByRole("button", { name: "취소" }));
  expect(calls.api.mock.calls.every(([, req]) => req.revision === undefined)).toBe(true);
  expect(screen.queryByText("7주차 보고서 재생성")).toBeNull();
});

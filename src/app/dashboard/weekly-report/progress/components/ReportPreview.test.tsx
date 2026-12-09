/**
 * @file src/app/dashboard/weekly-report/progress/components/ReportPreview.test.tsx
 * @description
 * 고객 진행보고 미리보기 렌더 검사 (7주차 예시 입력으로 만든 모델).
 *
 * 초보자 가이드:
 * 1. 슬라이드 5장 · 제목 · 보고 주차 강조
 * 2. 출처 보기에서 빈 칸("-")을 누르면 그 값을 넣는 화면으로 이동
 */

import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { buildReport } from "@/lib/progress-report/build";
import { inputWeek7 } from "@/lib/progress-report/__fixtures__/input-week7";
import { fieldHref } from "@/lib/progress-report/fields";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

import { ReportPreview } from "./ReportPreview";

describe("ReportPreview", () => {
  it("슬라이드 5장, 제목, 보고 주차 강조", () => {
    const { container } = render(<ReportPreview model={buildReport(inputWeek7())} showSources={false} />);
    expect(screen.getAllByTestId("report-slide")).toHaveLength(5);
    expect(screen.getByText("MES 고도화 진행 현황 / 예시 고객")).toBeTruthy();
    const cur = container.querySelector(".gwk.cur");
    expect(cur?.textContent).toBe("7");
    expect(container.querySelector("th.cur")?.textContent).toContain("7주차");
  });
  it("출처 보기: 빈 제목 칸을 누르면 설정 화면으로 이동", () => {
    const base = inputWeek7();
    const model = buildReport({ ...base, setting: { ...base.setting!, title: null } });
    render(<ReportPreview model={model} showSources />);
    const misses = screen.getAllByTitle(/보고서 제목/);
    fireEvent.click(misses[0]);
    expect(push).toHaveBeenCalledWith(fieldHref("title"));
  });
  it("출처 보기를 끄면 빈 칸은 버튼이 아니다", () => {
    const base = inputWeek7();
    const model = buildReport({ ...base, setting: { ...base.setting!, title: null } });
    render(<ReportPreview model={model} showSources={false} />);
    expect(screen.queryAllByTitle(/보고서 제목/)).toHaveLength(0);
  });
});

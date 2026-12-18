/**
 * @file src/app/dashboard/weekly-report/progress/components/ReportPreview.test.tsx
 * @description
 * 고객 진행보고 미리보기 렌더 검사 (7주차 예시 입력으로 만든 모델).
 *
 * 초보자 가이드:
 * 1. 슬라이드 4장 · 제목 · 보고 주차 강조 (3장 = 전주 실적 · 금주 계획, 4장 = 이슈 · 협의사항 · 계획 변경 한 장)
 * 2. 출처 보기에서 빈 칸("-")을 누르면 그 값을 넣는 화면으로 이동
 * 3. 단기 프로젝트 단계 띠는 날짜 있는 단계가 있을 때만 줄이 생긴다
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
  it("전주 실적에 미보고 계획과 진행중을 함께 표시한다", () => {
    const model = buildReport(inputWeek7({
      previousPlans: [{ id: "p", title: "제출 전 계획", code: "", linkedWbsId: null, ownerName: "담당" }],
      weeklyItems: [{ id: "r", title: "작업 중", type: "PREVIOUS_RESULT", resultState: "IN_PROGRESS",
        progress: 60, isAdditional: false, linkedWbsId: null, ownerName: "담당", effortDays: null, remarks: null, targetDate: null }],
    }));
    render(<ReportPreview model={model} showSources={false} />);
    expect(screen.getByText("제출 전 계획").closest("tr")?.textContent).toContain("확인 필요");
    expect(screen.getByText("작업 중").closest("tr")?.textContent).toContain("진행중");
  });

  it("슬라이드 4장, 제목, 보고 주차 강조", () => {
    const { container } = render(<ReportPreview model={buildReport(inputWeek7())} showSources={false} />);
    expect(screen.getAllByTestId("report-slide")).toHaveLength(4);
    expect(screen.getByText("MES 고도화 진행 현황 / 예시 고객")).toBeTruthy();
    const cur = container.querySelector(".gwk.cur");
    expect(cur?.textContent).toBe("7");
    expect(container.querySelector("th.cur")?.textContent).toContain("7주차");
  });
  it("3장이 전주 실적 · 금주 계획이고, 맨 뒤 4장 한 장에 이슈 · 협의사항 · 계획 변경이 위아래로 들어간다", () => {
    render(<ReportPreview model={buildReport(inputWeek7())} showSources={false} />);
    const slides = screen.getAllByTestId("report-slide");
    const subs = (el: HTMLElement) => Array.from(el.querySelectorAll(".sub")).map((s) => s.textContent ?? "");
    expect(slides[2].querySelector(".tt")?.textContent).toBe("MES 고도화 전주 실적 · 금주 계획 / 예시 고객");
    // 7주차(12/7 ~ 12/11) 보고서는 12/14 월요일에 보고한다: 실적은 금요일까지, 계획은 보고일이 든 주
    expect(slides[2].querySelector(".wkno")?.textContent).toContain("7주차 · 12/14(월) 보고");
    expect(subs(slides[2]).filter((s) => /전주 실적|금주 계획/.test(s))).toEqual([expect.stringContaining("전주 실적(12/7 ~ 12/11)"), expect.stringContaining("금주 계획(12/14 ~ 12/18)")]);
    expect(slides[2].querySelector(".pg")?.textContent).toBe("3");
    expect(slides[3].querySelector(".tt")?.textContent).toBe("MES 고도화 이슈 · 협의사항 · 계획 변경 / 예시 고객");
    expect(slides[3].querySelector(".pg")?.textContent).toBe("4");
    const order = subs(slides[3]).map((s) => ["이슈 및 해결 방안", "협의사항", "계획 변경"].find((k) => s.includes(k)));
    expect(order).toEqual(["이슈 및 해결 방안", "협의사항", "계획 변경"]);
  });
  it("단기 프로젝트 단계 띠: 날짜 있는 단계만 그리고, 없으면 줄이 없다", () => {
    const { container, unmount } = render(<ReportPreview model={buildReport(inputWeek7())} showSources={false} />);
    expect(Array.from(container.querySelectorAll(".gst")).map((e) => e.getAttribute("title"))).toEqual(["고객 시연 12/21~12/24"]);
    expect(screen.getAllByText("단기 프로젝트 단계").length).toBeGreaterThan(0);
    unmount();
    const sprints = [{ wbsId: "w3", deadline: "2026-12-24", stages: [{ name: "분석", start: null, end: null }] }];
    const r2 = render(<ReportPreview model={buildReport(inputWeek7({ sprints }))} showSources={false} />);
    expect(r2.container.querySelectorAll(".gst")).toHaveLength(0);
    expect(screen.queryAllByText("단기 프로젝트 단계")).toHaveLength(0);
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

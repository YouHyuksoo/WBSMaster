/**
 * @file src/app/dashboard/weekly-report/components/WeekCarousel.test.tsx
 * @description 주간보고 주차 선택: 좌우 화살표가 바로 앞 · 다음 주차를 선택하는지 검사합니다.
 * 초보자 가이드:
 * - 회귀: 화살표가 카드 목록만 밀어, 눌러도 보고서 주차가 바뀌지 않았다
 * - 2026-11-01(일) 시작 → 1주차 10/26(월)~10/30(금)
 */
import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { getProjectWeekDateRange } from "../constants";
import { WeekCarousel } from "./WeekCarousel";

const start = new Date(2026, 10, 1);
const info = (week: number) => {
  const r = getProjectWeekDateRange(start, week);
  return { year: 2026, week, weekStart: r.start, weekEnd: r.end };
};
const onChange = vi.fn();

function Host({ week }: { week: number }) {
  const [current, setCurrent] = useState(info(week));
  return (
    <WeekCarousel
      currentWeekInfo={current}
      projectStartDate={start}
      onWeekChange={(w) => { onChange(w); setCurrent(w); }}
      onGoToCurrentWeek={() => setCurrent(info(5))}
    />
  );
}
const selected = () => document.querySelector('[aria-current="date"]')?.textContent;
const button = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;

describe("주간보고 주차 선택", () => {
  it("다음 화살표는 다음 주차를, 이전 화살표는 앞 주차를 선택한다", () => {
    onChange.mockClear();
    render(<Host week={2} />);
    fireEvent.click(button("다음 주차"));
    expect(onChange).toHaveBeenLastCalledWith(info(3));
    expect(screen.getByText("2026년 3주차")).toBeTruthy();
    expect(selected()).toContain("3주");
    fireEvent.click(button("이전 주차"));
    fireEvent.click(button("이전 주차"));
    expect(onChange).toHaveBeenLastCalledWith(info(1));
    expect(selected()).toContain("1주");
    expect(screen.getByText("10/26 (월) ~ 10/30 (금)")).toBeTruthy();
  });

  it("1주차에서는 이전 화살표가 꺼진다", () => {
    render(<Host week={1} />);
    expect(button("이전 주차").disabled).toBe(true);
    expect(button("다음 주차").disabled).toBe(false);
  });

  it("카드 클릭과 오늘 버튼도 그 주차를 선택하고, 선택한 주차가 항상 표시된다", () => {
    render(<Host week={2} />);
    fireEvent.click(screen.getByRole("button", { name: /^4주/ }));
    expect(selected()).toContain("4주");
    fireEvent.click(screen.getByRole("button", { name: /오늘/ }));
    expect(selected()).toContain("5주");
  });
});

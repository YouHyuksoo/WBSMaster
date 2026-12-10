/**
 * @file src/app/dashboard/to-be/components/ToBeFilterBar.test.tsx
 * @description TO-BE 총괄표 필터(filterToBe · middleOptions · 중분류 연동)를 검사한다.
 *
 * 초보자 가이드:
 * 1. 대분류를 바꾸면 그 안에 없는 중분류는 풀린다
 */

import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { EMPTY_TO_BE_FILTER, filterToBe, middleOptions, ToBeFilterBar } from "./ToBeFilterBar";
import type { ToBeItem } from "../types";

const it_ = (id: string, majorCategory: string, middleCategory: string, taskName: string, changeType: ToBeItem["changeType"]) =>
  ({ id, majorCategory, middleCategory, taskName, changeType } as unknown as ToBeItem);
const items = [
  it_("1", "MASTER", "위치", "위치(공장 · 라인) 관리", "IMPROVE"),
  it_("2", "MASTER", "생산제조", "공정코드 · 라우팅 관리", "KEEP"),
  it_("3", "MATERIAL", "입고", "자재 입하 · IQC", "KEEP"),
  it_("4", "MATERIAL", "입고", "트레이 SCAN IN · OUT (광폭 · 절곡)", "NEW"),
];

describe("filterToBe", () => {
  it("네 조건을 모두 만족하는 것만", () => {
    expect(filterToBe(items, { ...EMPTY_TO_BE_FILTER, major: "MATERIAL" }).map((i) => i.id)).toEqual(["3", "4"]);
    expect(filterToBe(items, { major: "MATERIAL", middle: "입고", task: "scan", change: "NEW" }).map((i) => i.id)).toEqual(["4"]);
    expect(filterToBe(items, { ...EMPTY_TO_BE_FILTER, change: "KEEP" }).map((i) => i.id)).toEqual(["2", "3"]);
    expect(filterToBe(items, EMPTY_TO_BE_FILTER)).toHaveLength(4);
  });
  it("중분류 목록은 대분류 안의 것만, 가나다순", () => {
    expect(middleOptions(items, "MASTER")).toEqual(["생산제조", "위치"]);
    expect(middleOptions(items, "")).toEqual(["생산제조", "위치", "입고"]);
  });
  it("대분류를 바꾸면 그 안에 없는 중분류는 전체로 돌아간다", () => {
    const onChange = vi.fn();
    render(<ToBeFilterBar items={items} value={{ ...EMPTY_TO_BE_FILTER, major: "MASTER", middle: "위치" }} onChange={onChange} shown={1} />);
    fireEvent.change(screen.getByLabelText("대분류"), { target: { value: "MATERIAL" } });
    expect(onChange).toHaveBeenCalledWith({ ...EMPTY_TO_BE_FILTER, major: "MATERIAL", middle: "" });
  });
});

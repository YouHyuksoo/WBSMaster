/**
 * @file src/lib/report-calendar.test.ts
 * @description 주간보고의 저장·조회 기간과 실적·계획 사이 주말 경계를 확인한다.
 * 초보자 가이드:
 * 1. 기존 개인 보고서 조회와 확정한 고객 진행보고의 날짜 보존을 구분한다.
 */
import { describe, expect, it } from "vitest";
import { reportDates } from "./progress-report/format";
import { reportPeriod, withReportDates } from "./report-calendar";

describe("월~금 보고 기간", () => {
  it("기존 일요일 종료 보고서는 원자료를 바꾸지 않고 신규 보고서와 같은 날짜로 조회한다", () => {
    const old = {
      id: "report", weekStart: new Date("2026-12-13T15:00:00Z"), weekEnd: new Date("2026-12-20T14:59:59.999Z"),
    };
    const period = reportPeriod(new Date("2026-11-01"), 2026, 8);
    expect(withReportDates(old)).toEqual({ id: old.id, ...period });
    expect(period.weekEnd.toISOString()).toBe("2026-12-18T14:59:59.999Z");
    expect(old.weekEnd.toISOString()).toBe("2026-12-20T14:59:59.999Z");
  });

  it("기존 일요일 오후로 저장된 7·8주차도 해당 주 월요일부터 표시한다", () => {
    const report = { weekStart: new Date("2026-12-13T06:00:00Z"), weekEnd: new Date("2026-12-20T05:59:59.999Z") };
    expect(withReportDates(report)).toEqual(reportPeriod(new Date("2026-11-01"), 2026, 8));
  });

  it("금요일 마감 후 다음 월요일이 보고일이며 금주 계획은 금요일까지다", () => {
    expect(reportDates("2026-12-14 ~ 2026-12-18")).toEqual({
      resultRange: "12/14 ~ 12/18", reportDay: "12/21(월)", planRange: "12/21 ~ 12/25",
    });
    expect(reportDates("2026-12-28 ~ 2027-01-01")?.reportDay).toBe("1/4(월)");
  });

  it("기존 확정본은 당시 월~일 기간과 월요일 보고일을 유지한다", () => {
    expect(reportDates("2026-12-07 ~ 2026-12-13")).toEqual({
      resultRange: "12/7 ~ 12/13", reportDay: "12/14(월)", planRange: "12/14 ~ 12/20",
    });
  });
});

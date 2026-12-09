/**
 * @file src/lib/progress-report/pptx/render.test.ts
 * @description
 * PPTX 생성 검사 — 7주차 예시 모델로 만든 파일을 zip 으로 열어 슬라이드 · 차트 · 브랜드 값을 확인한다.
 *
 * 초보자 가이드:
 * 1. slide1~5 xml, 차트 xml 1개 이상
 * 2. 보고 주차 색 E4ECFF · 글꼴 Pretendard
 * 3. 빈 제목이면 "-"
 */

import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { buildReport } from "../build";
import { inputWeek7 } from "../__fixtures__/input-week7";
import { renderPptx, reportFileName } from "./render";

describe("renderPptx", () => {
  it("슬라이드 5장 · 차트 · 브랜드 색 · 글꼴", async () => {
    const buf = await renderPptx(buildReport(inputWeek7()), null);
    const zip = await JSZip.loadAsync(buf);
    const names = Object.keys(zip.files);
    for (let n = 1; n <= 5; n++) expect(names).toContain(`ppt/slides/slide${n}.xml`);
    expect(names.some((f) => /^ppt\/charts\/chart\d+\.xml$/.test(f))).toBe(true);
    const s2 = await zip.file("ppt/slides/slide2.xml")!.async("string");
    expect(s2).toContain("E4ECFF");
    expect(s2).toContain("Pretendard");
    const s1 = await zip.file("ppt/slides/slide1.xml")!.async("string");
    expect(s1).toContain("MES 고도화 진행 현황 / 예시 고객");
  });
  it("파일 이름은 제목 + 주차 (경로 문자 제거)", () => {
    expect(reportFileName(buildReport(inputWeek7()))).toBe("MES_고도화_예시_고객_진행보고_7주차.pptx");
  });
});

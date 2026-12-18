/**
 * @file src/lib/progress-report/pptx/render.test.ts
 * @description
 * PPTX 생성 검사 — 7주차 예시 모델로 만든 파일을 zip 으로 열어 슬라이드 · 차트 · 브랜드 값을 확인한다.
 *
 * 초보자 가이드:
 * 1. slide1~4 xml, 차트 xml 1개 이상 (3장 = 전주 실적 · 금주 계획, 맨 뒤 4장 = 이슈 · 협의사항 · 계획 변경 한 장, 넘치면 같은 제목으로 다음 장)
 * 2. 보고 주차 색 E4ECFF · 글꼴 Pretendard
 * 3. 빈 제목이면 "-"
 * 4. 1장 간트의 단기 프로젝트 단계 띠
 */

import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { snapshotFromWbs } from "../baseline";
import { buildReport } from "../build";
import { inputWeek7 } from "../__fixtures__/input-week7";
import { renderPptx, reportFileName } from "./render";
import { RECORDS_TITLE, WEEK_TITLE, lineCount, rowHeight } from "./slides-3-4";

describe("renderPptx", () => {
  it("전주 실적에 진행중과 진척을 구분하고 실적이 없는 계획도 출력한다", async () => {
    const model = buildReport(inputWeek7({
      previousPlans: [{ id: "p", title: "이월 계획", code: "", linkedWbsId: null, ownerName: "담당" }],
      weeklyItems: ["IN_PROGRESS", "ADVANCED", "HOLD", "POSTPONED", "DELAYED", "COMPLETED"].map(resultState => ({
        id: resultState, resultState, title: "실적 " + resultState, progress: 40, type: "PREVIOUS_RESULT",
        ownerName: "담당", isAdditional: false, linkedWbsId: null, effortDays: null, remarks: null, targetDate: null,
      })),
    }));
    const zip = await JSZip.loadAsync(await renderPptx(model, null));
    const xml = await zip.file("ppt/slides/slide3.xml")!.async("string");
    for (const label of ["상태", "이월 계획", "확인 필요", "진행중", "진척", "보류", "연기", "지연", "완료"]) {
      expect(xml).toContain(">" + label + "</a:t>");
    }
  });
  it("확정 전 PPTX의 작업 종료일과 변경 이력에 최신 WBS를 쓴다", async () => {
    const input = structuredClone(inputWeek7());
    input.baseline = { version: 6, items: snapshotFromWbs(input.wbs) };
    input.wbs.find(row => row.id === "w31")!.end = "2026-12-19";
    const zip = await JSZip.loadAsync(await renderPptx(buildReport(input), null));
    expect(await zip.file("ppt/slides/slide2.xml")!.async("string")).toContain("12/19");
    expect(await zip.file("ppt/slides/slide4.xml")!.async("string")).toContain("2026-12-19");
  });
  it("슬라이드 4장 · 차트 · 브랜드 색 · 글꼴", async () => {
    const buf = await renderPptx(buildReport(inputWeek7()), null);
    const zip = await JSZip.loadAsync(buf);
    const names = Object.keys(zip.files);
    for (let n = 1; n <= 4; n++) expect(names).toContain(`ppt/slides/slide${n}.xml`);
    expect(names).not.toContain("ppt/slides/slide5.xml");
    expect(names.some((f) => /^ppt\/charts\/chart\d+\.xml$/.test(f))).toBe(true);
    const s2 = await zip.file("ppt/slides/slide2.xml")!.async("string");
    expect(s2).toContain("E4ECFF");
    expect(s2).toContain("Pretendard");
    const s1 = await zip.file("ppt/slides/slide1.xml")!.async("string");
    expect(s1).toContain("MES 고도화 진행 현황 / 예시 고객");
  });
  it("1장 간트에 단기 프로젝트 단계 띠 (날짜 있는 단계가 없으면 줄이 없다)", async () => {
    const slide1 = async (model: ReturnType<typeof buildReport>) => (await JSZip.loadAsync(await renderPptx(model, null))).file("ppt/slides/slide1.xml")!.async("string");
    const s1 = await slide1(buildReport(inputWeek7()));
    expect(s1).toContain("단기 프로젝트 단계");
    expect(s1).toContain("C00000");
    expect(s1).toContain("고객 시연");
    const none = await slide1(buildReport(inputWeek7({ sprints: [{ wbsId: "w3", deadline: "2026-12-24", stages: [{ name: "분석", start: null, end: null }] }] })));
    expect(none).not.toContain("단기 프로젝트 단계");
  });
  it("3장이 전주 실적 · 금주 계획, 맨 뒤 4장 한 장에 이슈 · 협의사항 · 계획 변경", async () => {
    const zip = await JSZip.loadAsync(await renderPptx(buildReport(inputWeek7()), null));
    const s3 = await zip.file("ppt/slides/slide3.xml")!.async("string");
    expect(s3).toContain(WEEK_TITLE);
    expect(s3).not.toContain("제출된 주간보고");
    // 7주차(12/7 ~ 12/11) 보고서: 보고일 12/14(월), 실적은 금요일까지, 계획은 보고일이 든 주
    expect(s3).toContain("7주차 · 12/14(월) 보고");
    expect(s3).toContain("(12/7 ~ 12/11)");
    expect(s3).toContain("(12/14 ~ 12/18)");
    expect(s3).not.toContain("협의사항");
    const s4 = await zip.file("ppt/slides/slide4.xml")!.async("string");
    expect(s4).toContain(RECORDS_TITLE);
    const at = ["이슈 및 해결 방안", "협의사항</a:t>", "계획 변경</a:t>"].map((k) => s4.indexOf(k));
    expect(at.every((x) => x >= 0)).toBe(true);
  });
  it("맨 뒤 장이 넘치면 같은 제목으로 다음 장에 잇고, 전주 실적 · 금주 계획은 3장 그대로다", async () => {
    const model = buildReport(inputWeek7());
    const one = model.slide3.issues[0];
    model.slide3.issues = Array.from({ length: 8 }, (_, k) => ({ ...one, key: `i${k}` }));
    const zip = await JSZip.loadAsync(await renderPptx(model, null));
    const texts = await Promise.all(Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f)).sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0])).map((f) => zip.file(f)!.async("string")));
    const merged = texts.filter((x) => x.includes(RECORDS_TITLE));
    expect(merged.length).toBeGreaterThan(1);
    expect(texts).toHaveLength(3 + merged.length);
    expect(texts[2]).toContain(WEEK_TITLE);
    expect(texts.at(-1)).toContain(RECORDS_TITLE);
    // 이슈 8건이 빠짐없이 나가고, 협의사항 · 계획 변경은 마지막 이어진 장에 한 번씩
    expect(merged.join("").split("영향: ").length - 1).toBe(8);
    expect(merged.join("").split("협의사항</a:t>").length - 1).toBe(1);
  });
  it("줄 높이 어림: 칸 폭을 넘는 글자는 줄 수만큼 높아진다", () => {
    expect(lineCount("가".repeat(10), 130)).toBe(1);
    expect(lineCount("가".repeat(25), 130)).toBe(3);
    expect(lineCount("가\n나", 130)).toBe(2);
    expect(rowHeight(["짧다", "가".repeat(25)], [130, 130])).toBeGreaterThan(rowHeight(["짧다", "짧다"], [130, 130]));
    expect(rowHeight(["-"], [50])).toBe(22);
  });
  it("파일 이름은 제목 + 주차 (경로 문자 제거)", () => {
    expect(reportFileName(buildReport(inputWeek7()))).toBe("MES_고도화_예시_고객_진행보고_7주차.pptx");
  });
});

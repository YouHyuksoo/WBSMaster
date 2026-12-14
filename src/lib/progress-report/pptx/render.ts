/**
 * @file src/lib/progress-report/pptx/render.ts
 * @description
 * 보고서 모델 → PPTX 파일 바이트. 미리보기와 같은 모델 · 같은 배치 (설계 5장 규칙, 슬라이드는 4장).
 *
 * 초보자 가이드:
 * 1. renderPptx(model, logo) — logo 는 로고 이미지 바이트와 MIME (없으면 null)
 * 2. 슬라이드 순서: 진행 현황 → 진도 상세 → 금주 · 차주 → 이슈 · 협의 · 계획 변경(한 장, 맨 뒤) (넘치면 같은 제목으로 이어짐)
 * 3. 파일 이름은 reportFileName (보고서 제목 + 주차)
 */

import PptxGenJS from "pptxgenjs";
import type { ReportModel } from "../model";
import type { Deck } from "./frame";
import { slide1, slide2 } from "./slides-1-2";
import { slide3, slide4 } from "./slides-3-4";
import { FONT } from "./style";

export interface LogoImage { bytes: Uint8Array; mime: string }

export async function renderPptx(model: ReportModel, logo: LogoImage | null): Promise<Buffer> {
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.theme = { headFontFace: FONT, bodyFontFace: FONT };
  pptx.title = model.meta.title.value ?? "고객 진행보고";
  const d: Deck = {
    pptx, model, page: 0,
    logo: logo ? { data: `${logo.mime};base64,${Buffer.from(logo.bytes).toString("base64")}` } : null,
  };
  slide1(d);
  slide2(d);
  slide3(d);
  slide4(d);
  return (await pptx.write({ outputType: "nodebuffer" })) as Buffer;
}

/** "MES 고도화 / 고객" 7주차 → "MES_고도화_고객_진행보고_7주차.pptx" */
export function reportFileName(model: ReportModel): string {
  const base = (model.meta.title.value ?? "고객").replace(/[\\/:*?"<>|]+/g, " ").trim().replace(/\s+/g, "_");
  return `${base}_진행보고_${model.meta.week.value ?? ""}주차.pptx`;
}

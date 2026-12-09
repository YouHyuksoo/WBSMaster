/**
 * @file src/app/dashboard/weekly-report/progress/components/ReportPreview.tsx
 * @description
 * 고객 진행보고 미리보기 — 16:9 슬라이드 5장을 PPTX 와 같은 배치로 보여 준다.
 *
 * 초보자 가이드:
 * 1. 화면 폭이 1280px 보다 좁으면 zoom 으로 줄인다
 * 2. showSources 를 켜면 빈 칸이 "-" 버튼이 되어 누르면 그 값을 넣는 화면으로 간다
 * 3. 모든 값은 보고서 모델(ReportModel)에서 온다 — 확정본이면 저장된 숫자 그대로
 */

"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { ReportModel } from "@/lib/progress-report/model";
import { SLIDE_CSS } from "./slide-css";
import { SlideCtx } from "./slide-kit";
import { Slide1 } from "./Slide1";
import { Slide2 } from "./Slide2";
import { Slide3, Slide4, Slide5 } from "./Slides345";

export function ReportPreview({ model, showSources }: { model: ReportModel; showSources: boolean }) {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => setZoom(Math.min(1, e.contentRect.width / 1300)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} className="w-full overflow-x-auto rounded-lg bg-zinc-500/20 p-4">
      <style>{SLIDE_CSS}</style>
      <SlideCtx.Provider value={{ showSources, go: (href) => router.push(href) }}>
        <div className="prs" style={{ zoom }}>
          <Slide1 model={model} />
          <Slide2 model={model} />
          <Slide3 model={model} />
          <Slide4 model={model} />
          <Slide5 model={model} />
        </div>
      </SlideCtx.Provider>
    </div>
  );
}

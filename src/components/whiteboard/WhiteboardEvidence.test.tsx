/**
 * @file src/components/whiteboard/WhiteboardEvidence.test.tsx
 * @description 등록 항목 수정 창의 "화이트보드 근거" 영역 테스트입니다.
 * 초보자 가이드: 근거 조각이 있으면 제목과 칩을, 없으면 아무것도 그리지 않는다.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WhiteboardEvidence } from "./WhiteboardEvidence";

function renderWith(data: unknown[]) {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(data), { status: 200 })));
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><WhiteboardEvidence entityType="FIELD_ISSUE" entityId="fi1" /></QueryClientProvider>);
}

afterEach(() => vi.unstubAllGlobals());

describe("WhiteboardEvidence", () => {
  it("근거 2건이면 제목과 칩 2개", async () => {
    renderWith([
      { pieceId: "p1", kind: "TEXT", label: "메신저 · 김재욱", quote: "LOT 번호가 안 찍혀요" },
      { pieceId: "p2", kind: "IMAGE", label: "라벨 화면.png", quote: null },
    ]);
    expect(await screen.findByText("화이트보드 근거")).toBeTruthy();
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(2);
    expect(links[0].getAttribute("href")).toBe("/dashboard/whiteboard?piece=p1");
  });

  it("근거가 없으면 아무것도 그리지 않는다", async () => {
    const { container } = renderWith([]);
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(container.textContent).toBe("");
  });
});

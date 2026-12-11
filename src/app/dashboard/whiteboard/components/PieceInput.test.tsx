/**
 * @file src/app/dashboard/whiteboard/components/PieceInput.test.tsx
 * @description 조각 넣기 칸의 붙여넣기 동작 테스트입니다.
 * 초보자 가이드: 그림을 붙여 넣으면 바로 파일 조각으로 넣고, 글을 붙여 넣으면 입력칸에 채운다.
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { PieceInput } from "./PieceInput";

describe("PieceInput", () => {
  it("그림이 든 붙여넣기는 onAddFile 을 한 번 부른다", () => {
    const onAddFile = vi.fn();
    render(<PieceInput onAddText={vi.fn()} onAddFile={onAddFile} busy={false} />);
    const file = new File(["x"], "image.png", { type: "image/png" });
    fireEvent.paste(screen.getByLabelText("조각 내용"), { clipboardData: { files: [file], getData: () => "" } });
    expect(onAddFile).toHaveBeenCalledTimes(1);
    expect(onAddFile.mock.calls[0][0]).toBe(file);
  });

  it("글 붙여넣기는 파일로 넣지 않고, [넣기]를 누르면 onAddText", () => {
    const onAddFile = vi.fn();
    const onAddText = vi.fn();
    render(<PieceInput onAddText={onAddText} onAddFile={onAddFile} busy={false} />);
    const box = screen.getByLabelText("조각 내용");
    fireEvent.paste(box, { clipboardData: { files: [], getData: () => "LOT 번호가 안 찍혀요" } });
    fireEvent.change(box, { target: { value: "LOT 번호가 안 찍혀요" } });
    fireEvent.click(screen.getByRole("button", { name: /넣기$/ }));
    expect(onAddFile).not.toHaveBeenCalled();
    expect(onAddText).toHaveBeenCalledWith("LOT 번호가 안 찍혀요", undefined);
  });
});

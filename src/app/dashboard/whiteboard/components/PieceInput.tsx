/**
 * @file src/app/dashboard/whiteboard/components/PieceInput.tsx
 * @description 화이트보드에 조각을 넣는 칸입니다 (붙여넣기 · 끌어놓기 · 직접 입력).
 * 초보자 가이드:
 * - 그림 · 파일을 붙여 넣거나(Ctrl+V) 끌어 놓으면 바로 그 파일을 조각으로 넣는다.
 * - 글은 입력칸에 채운 뒤 [넣기](또는 Ctrl+Enter)로 넣는다. 제목은 선택.
 */
"use client";

import { useState, type ClipboardEvent, type DragEvent } from "react";
import { Button } from "@/components/ui";

interface Props {
  onAddText: (text: string, title?: string) => void;
  onAddFile: (file: File) => void;
  busy: boolean;
}

export function PieceInput({ onAddText, onAddFile, busy }: Props) {
  const [text, setText] = useState("");
  const [title, setTitle] = useState("");
  const [dragging, setDragging] = useState(false);

  const addFiles = (files: FileList | File[] | null | undefined) => {
    const list = Array.from(files ?? []);
    list.forEach((f) => onAddFile(f));
    return list.length > 0;
  };
  const onPaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    if (addFiles(e.clipboardData?.files)) e.preventDefault();
  };
  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    addFiles(e.dataTransfer?.files);
  };
  const submit = () => {
    const t = text.trim();
    if (!t) return;
    onAddText(t, title.trim() || undefined);
    setText("");
    setTitle("");
  };

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      className={`rounded-xl border-2 border-dashed p-3 space-y-2 transition-colors ${dragging ? "border-primary bg-primary/5" : "border-border dark:border-border-dark bg-background-white dark:bg-surface-dark"}`}
    >
      <input
        aria-label="조각 제목"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="제목 (선택) — 예: 메신저 · 김재욱 과장"
        className="w-full px-3 py-1.5 rounded-lg bg-surface dark:bg-background-dark border border-border dark:border-border-dark text-sm text-text dark:text-white"
      />
      <textarea
        aria-label="조각 내용"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onPaste={onPaste}
        onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submit(); }}
        placeholder="메신저 대화 · 회의 메모 · 복사한 문장을 붙여 넣으세요. 그림(캡처)은 Ctrl+V, 문서는 끌어 놓으면 바로 들어갑니다."
        className="w-full min-h-24 max-h-60 field-sizing-content resize-y px-3 py-2 rounded-lg bg-surface dark:bg-background-dark border border-border dark:border-border-dark text-sm text-text dark:text-white"
      />
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-text-secondary">그림 png · jpg · webp · gif 5MB, 문서 txt · md · docx · pdf · xlsx · xls · csv 5MB</span>
        <div className="flex items-center gap-2">
          <label className="cursor-pointer text-xs text-primary hover:underline">
            파일 고르기
            <input type="file" multiple className="hidden" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
          </label>
          <Button variant="primary" size="sm" leftIcon="add" onClick={submit} disabled={busy || !text.trim()}>넣기</Button>
        </div>
      </div>
    </div>
  );
}

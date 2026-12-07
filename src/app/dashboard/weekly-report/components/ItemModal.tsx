/**
 * @file src/app/dashboard/weekly-report/components/ItemModal.tsx
 * @description
 * 주간보고 항목 추가/수정 모달 컴포넌트입니다.
 * 업무 카테고리, 내용, 진행률 등을 입력받습니다.
 *
 * 초보자 가이드:
 * 1. **카테고리 선택**: 업무 구분 드롭다운
 * 2. **업무 내용**: 제목과 상세 설명 입력
 * 3. **목표일**: 날짜 선택
 * 4. **상태/진행률**: 전주 실적인 경우에만 표시. 상태는 진행중 · 완료 둘뿐이고, 완료 = 진행률 100% 로 함께 움직인다
 * 5. **추가 업무 체크**: 계획에 없던 추가 업무 표시
 */

"use client";

import React, { useState, useEffect } from "react";
import { Modal, Button } from "@/components/ui";
import { WeeklyReportItem, WorkCategory } from "@/lib/api";
import { WORK_CATEGORIES, formatDate, getResultState, RESULT_STATE_MAP, type ResultState } from "../constants";
import { ItemFormData } from "../types";

interface ItemModalProps {
  /** 모달 표시 여부 */
  isOpen: boolean;
  /** 편집할 항목 (null이면 새 항목 생성) */
  item: WeeklyReportItem | null;
  /** 모달 닫기 핸들러 */
  onClose: () => void;
  /** 저장 핸들러 (Promise 반환 시 로딩 상태 표시) */
  onSave: (item: Partial<WeeklyReportItem>) => void | Promise<void>;
}

/**
 * 항목 추가/수정 모달 컴포넌트
 */
export function ItemModal({ isOpen, item, onClose, onSave }: ItemModalProps) {
  // 저장 중 상태
  const [isSaving, setIsSaving] = useState(false);

  // 폼 상태
  const [formData, setFormData] = useState<ItemFormData>({
    category: "DEVELOPMENT",
    title: "",
    description: "",
    targetDate: "",
    remarks: "",
    isAdditional: false,
    isCompleted: false,
    progress: 0,
  });

  // 모달이 열릴 때 항목 데이터로 폼 초기화
  useEffect(() => {
    if (isOpen && item) {
      setFormData({
        category: item.category || "DEVELOPMENT",
        title: item.title || "",
        description: item.description || "",
        targetDate: item.targetDate ? formatDate(item.targetDate) : "",
        remarks: item.remarks || "",
        isAdditional: item.isAdditional || false,
        isCompleted: item.isCompleted || false,
        progress: item.progress ?? 0,
      });
    }
  }, [isOpen, item]);

  /** 폼 제출 핸들러 */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim() || isSaving) return;

    setIsSaving(true);
    try {
      await onSave({
        type: item?.type,
        category: formData.category,
        title: formData.title,
        description: formData.description || undefined,
        targetDate: formData.targetDate || undefined,
        remarks: formData.remarks || undefined,
        isAdditional: formData.isAdditional,
        isCompleted: formData.isCompleted,
        progress: formData.progress,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const isPreviousType = item?.type === "PREVIOUS_RESULT";
  const isEditing = item?.id && item.id !== "";

  // 모달 제목: 생성/수정 + 전주실적/차주계획 조합
  const getModalTitle = () => {
    const action = isEditing ? "수정" : "추가";
    const type = isPreviousType ? "전주 실적" : "차주 계획";
    return `${type} ${action}`;
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={getModalTitle()} size="lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* 카테고리 */}
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">
            업무 구분
          </label>
          <select
            value={formData.category}
            onChange={(e) =>
              setFormData({ ...formData, category: e.target.value as WorkCategory })
            }
            className="w-full px-3 py-2 rounded-lg border border-border bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          >
            {WORK_CATEGORIES.map((cat) => (
              <option key={cat.value} value={cat.value}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>

        {/* 제목 */}
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">
            업무 내용 *
          </label>
          <input
            type="text"
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            placeholder="업무 내용을 입력하세요"
            className="w-full px-3 py-2 rounded-lg border border-border bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            required
          />
        </div>

        {/* 상세 설명 */}
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">
            상세 설명
          </label>
          <textarea
            value={formData.description}
            onChange={(e) =>
              setFormData({ ...formData, description: e.target.value })
            }
            placeholder="상세 설명을 입력하세요"
            className="w-full px-3 py-2 rounded-lg border border-border bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary field-sizing-content min-h-24 max-h-[40vh] resize-y"
          />
        </div>

        {/* 목표일 */}
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">
            목표일
          </label>
          <input
            type="date"
            value={formData.targetDate}
            onChange={(e) =>
              setFormData({ ...formData, targetDate: e.target.value })
            }
            className="w-full px-3 py-2 rounded-lg border border-border bg-card text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

        {/* 전주 실적인 경우에만 진행률/완료 표시 */}
        {isPreviousType && (
          <>
            {/* 상태: 진행중 · 완료 */}
            <fieldset>
              <legend className="block text-sm font-medium text-foreground mb-1">상태</legend>
              <div className="flex gap-2">
                {(Object.keys(RESULT_STATE_MAP) as ResultState[]).map((state) => (
                  <label
                    key={state}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm cursor-pointer focus-within:ring-2 focus-within:ring-primary ${
                      getResultState(formData) === state ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground"
                    }`}
                  >
                    <input
                      type="radio"
                      name="resultState"
                      className="accent-primary"
                      checked={getResultState(formData) === state}
                      onChange={() =>
                        setFormData({
                          ...formData,
                          isCompleted: state === "COMPLETED",
                          progress: state === "COMPLETED" ? 100 : Math.min(formData.progress, 90),
                        })
                      }
                    />
                    {RESULT_STATE_MAP[state].label}
                  </label>
                ))}
              </div>
            </fieldset>

            {/* 진행률 */}
            <div>
              <label htmlFor="itemProgress" className="block text-sm font-medium text-foreground mb-1">
                진행률: {formData.progress > 0 ? `${formData.progress}%` : "미입력"}
              </label>
              <input
                id="itemProgress"
                type="range"
                min="0"
                max="100"
                step="10"
                value={formData.progress}
                onChange={(e) => {
                  const progress = parseInt(e.target.value);
                  setFormData({ ...formData, progress, isCompleted: progress >= 100 });
                }}
                className="w-full"
              />
            </div>

            {/* 추가 업무 여부 */}
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="isAdditional"
                checked={formData.isAdditional}
                onChange={(e) =>
                  setFormData({ ...formData, isAdditional: e.target.checked })
                }
                className="rounded border-border"
              />
              <label htmlFor="isAdditional" className="text-sm text-foreground">
                계획에 없던 추가 업무
              </label>
            </div>
          </>
        )}

        {/* 버튼 */}
        <div className="flex justify-end gap-2 pt-4">
          <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
            취소
          </Button>
          <Button type="submit" isLoading={isSaving} disabled={isSaving}>
            {isEditing ? "수정" : "저장"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

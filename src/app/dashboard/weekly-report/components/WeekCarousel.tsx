/**
 * @file src/app/dashboard/weekly-report/components/WeekCarousel.tsx
 * @description
 * 주간 선택 캐로셀 컴포넌트입니다.
 * 프로젝트 시작일 기반으로 선택한 주차와 앞뒤 2주를 카드 형태로 표시합니다.
 * 스타일은 globals.css의 .week-carousel 클래스를 사용합니다.
 *
 * 초보자 가이드:
 * 1. **현재 주차 기반 렌더링**: currentWeekInfo를 기반으로 전후 주차 계산
 * 2. **좌우 화살표**: 바로 앞 · 다음 주차를 선택한다 (카드 목록만 밀지 않는다. 회귀: 화살표를 눌러도 보고서가 그대로라 헷갈렸다)
 * 3. **주차 선택**: 개별 주차 카드 클릭으로 선택
 * 4. **프로젝트 시작일 필수**: projectStartDate가 없으면 렌더링 안 됨
 */

"use client";

import React, { useMemo } from "react";
import { Icon } from "@/components/ui";
import {
  getProjectWeekDateRange,
  formatShortDate,
} from "../constants";

/** 주차별 제출 상태 */
interface WeekSubmitStatus {
  weekNumber: number;
  status: "DRAFT" | "SUBMITTED" | null; // null = 보고서 없음
}

interface WeekCarouselProps {
  /** 현재 선택된 주차 정보 */
  currentWeekInfo: {
    year: number;
    week: number;
    weekStart: Date;
    weekEnd: Date;
  };
  /** 프로젝트 시작일 (필수) */
  projectStartDate?: Date;
  /** 주차별 제출 상태 목록 */
  weekSubmitStatuses?: WeekSubmitStatus[];
  /** 주차 변경 콜백 */
  onWeekChange: (weekInfo: {
    year: number;
    week: number;
    weekStart: Date;
    weekEnd: Date;
  }) => void;
  /** 이번 주로 이동 콜백 */
  onGoToCurrentWeek: () => void;
}

/**
 * 주간 선택 캐로셀 컴포넌트
 * 선택한 주차를 가운데 두고 앞뒤 2주를 카드로 표시하며, 좌우 화살표로 한 주씩 넘깁니다.
 */
export function WeekCarousel({
  currentWeekInfo,
  projectStartDate,
  weekSubmitStatuses = [],
  onWeekChange,
  onGoToCurrentWeek,
}: WeekCarouselProps) {
  /** 주차별 제출 상태 조회 */
  const getWeekStatus = (weekNum: number) => {
    const found = weekSubmitStatuses.find((s) => s.weekNumber === weekNum);
    return found?.status || null;
  };

  /**
   * 캐로셀에 표시할 5개 주차 계산
   */
  const carouselWeeks = useMemo(() => {
    if (!projectStartDate) return [];
    const weeks = [];
    for (let i = -2; i <= 2; i++) {
      const weekNum = currentWeekInfo.week + i;
      if (weekNum < 1) continue;

      const { start, end } = getProjectWeekDateRange(projectStartDate, weekNum);

      weeks.push({
        week: weekNum,
        year: currentWeekInfo.year,
        start,
        end,
        isSelected: i === 0,
      });
    }
    return weeks;
  }, [currentWeekInfo, projectStartDate]);

  // 훅(useMemo)을 모두 부른 뒤에 돌아간다 (앞에서 돌아가면 훅 순서가 깨진다)
  if (!projectStartDate) {
    return null;
  }

  /** 주차 선택 (카드 클릭 · 좌우 화살표 공통) */
  const selectWeek = (week: number) => {
    const { start, end } = getProjectWeekDateRange(projectStartDate, week);
    onWeekChange({ year: currentWeekInfo.year, week, weekStart: start, weekEnd: end });
  };

  return (
    <div className="week-carousel">
      {/* 헤더: 현재 주차 정보 + 오늘 버튼 */}
      <div className="week-carousel__header">
        <div>
          <div className="week-carousel__title">
            {currentWeekInfo.year}년 {currentWeekInfo.week}주차
          </div>
          <div className="week-carousel__date">
            {formatShortDate(currentWeekInfo.weekStart)} ~ {formatShortDate(currentWeekInfo.weekEnd)}
          </div>
        </div>
        <button
          onClick={onGoToCurrentWeek}
          className="week-carousel__today-btn"
        >
          <Icon name="today" size="sm" />
          오늘
        </button>
      </div>

      {/* 캐로셀: 이전 버튼 + 카드 리스트 + 다음 버튼 */}
      <div className="week-carousel__wrapper">
        {/* 이전 버튼 */}
        <button
          type="button"
          aria-label="이전 주차"
          title="이전 주차"
          onClick={() => selectWeek(currentWeekInfo.week - 1)}
          disabled={currentWeekInfo.week <= 1}
          className="week-carousel__nav-btn"
        >
          <Icon name="chevron_left" size="sm" />
        </button>

        {/* 주차 카드 리스트 */}
        <div className="week-carousel__list">
          {carouselWeeks.map((week) => {
            const status = getWeekStatus(week.week);
            return (
              <button
                key={`${week.year}-w${week.week}`}
                aria-current={week.isSelected ? "date" : undefined}
                onClick={() => selectWeek(week.week)}
                className={`week-carousel__card ${
                  week.isSelected ? "week-carousel__card--selected" : ""
                }`}
              >
                <div className="week-carousel__card-header">
                  <span className="week-carousel__card-week">{week.week}주</span>
                  {/* 제출 상태 표시 */}
                  {status === "SUBMITTED" && (
                    <Icon name="check_circle" size="xs" className="text-emerald-500" />
                  )}
                  {status === "DRAFT" && (
                    <Icon name="edit_note" size="xs" className="text-amber-500" />
                  )}
                </div>
                <span className="week-carousel__card-date">
                  {formatShortDate(week.start)}
                </span>
              </button>
            );
          })}
        </div>

        {/* 다음 버튼 */}
        <button
          type="button"
          aria-label="다음 주차"
          title="다음 주차"
          onClick={() => selectWeek(currentWeekInfo.week + 1)}
          className="week-carousel__nav-btn"
        >
          <Icon name="chevron_right" size="sm" />
        </button>
      </div>
    </div>
  );
}

/**
 * @file src/app/dashboard/weekly-report/components/ReportDetailView.tsx
 * @description
 * 주간보고 상세/등록/수정 화면 컴포넌트입니다.
 * 좌측: 전주 실적, 우측: 차주 계획, 하단: 이슈 섹션
 *
 * 초보자 가이드:
 * 1. **WeekCarousel**: 주차 선택 캐로셀
 * 2. **2컬럼 레이아웃**: 왼쪽 전주 실적, 오른쪽 차주 계획
 * 3. **자동 로드**: 전주 차주계획을 금주 실적으로 자동 불러오기
 * 4. **이슈 섹션**: React-Quill 리치텍스트 에디터
 * 5. **상태 관리**: 임시저장, 제출 완료, 제출 취소
 */

"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { Icon, Button } from "@/components/ui";
import {
  useCurrentUser,
  useWeeklyReports,
  useWeeklyReport,
  useCreateWeeklyReport,
  useUpdateWeeklyReport,
  useAutoLoadData,
  useCreateReportItem,
  useUpdateReportItem,
  useDeleteReportItem,
  useBulkCreateReportItems,
} from "@/hooks";
import { useProject, useToast } from "@/contexts";
import { WeeklyReportItem, ReportItemType, WorkCategory } from "@/lib/api";
import {
  getProjectWeekInfo,
  getCategoryInfo,
  REPORT_STATUS_MAP,
} from "../constants";
import { WeekCarousel } from "./WeekCarousel";
import { ReportItemRow } from "./ReportItemRow";
import { ItemModal } from "./ItemModal";
import { AiWriteModal } from "./AiWriteModal";
import { pairPlans } from "@/lib/weekly-carry";
import { toDay } from "@/lib/progress-report/dates";
import { WeekInfo, ReportWithRelations } from "../types";
import dynamic from "next/dynamic";

// SSR 비활성화 RichTextEditor
const RichTextEditor = dynamic(
  () => import("@/components/ui/RichTextEditor"),
  { ssr: false }
);

interface ReportDetailViewProps {
  /** 선택된 보고서 (수정 모드) */
  selectedReport?: ReportWithRelations | null;
  /** 초기 주차 정보 (새 작성 모드) */
  initialWeekInfo?: WeekInfo | null;
  /** 목록으로 돌아가기 핸들러 */
  onBack: () => void;
}

/**
 * 주간보고 상세/등록/수정 화면 컴포넌트
 */
export function ReportDetailView({
  selectedReport,
  initialWeekInfo,
  onBack,
}: ReportDetailViewProps) {
  const { data: currentUser } = useCurrentUser();
  const { selectedProject, selectedProjectId } = useProject();
  const toast = useToast();

  // 보고서 조회 대상 사용자 ID
  const viewingUserId = selectedReport?.userId || currentUser?.id;

  // 주차 상태 초기화
  const [currentWeekInfo, setCurrentWeekInfo] = useState<WeekInfo>(() => {
    // 선택된 보고서가 있으면 해당 주차 정보 사용
    if (selectedReport) {
      return {
        year: selectedReport.year,
        week: selectedReport.weekNumber,
        weekStart: new Date(selectedReport.weekStart),
        weekEnd: new Date(selectedReport.weekEnd),
      };
    }
    // 초기 주차 정보가 있으면 사용
    if (initialWeekInfo) {
      return initialWeekInfo;
    }
    // 없으면 기본값
    return {
      year: new Date().getFullYear(),
      week: 1,
      weekStart: new Date(),
      weekEnd: new Date(),
    };
  });

  const [issueContent, setIssueContent] = useState("");
  const [issueEdited, setIssueEdited] = useState(false);
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<WeeklyReportItem | null>(null);
  const [savingAction, setSavingAction] = useState<"temp" | "submit" | "cancel" | null>(null);

  // AI 작성 모달 상태
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [aiTargetType, setAiTargetType] = useState<ReportItemType>("PREVIOUS_RESULT");

  // 현재 주차 보고서 필터 메모이제이션 (불필요한 쿼리 재실행 방지)
  const currentWeekReportFilters = useMemo(
    () => ({
      projectId: selectedProjectId || undefined,
      userId: viewingUserId,
      year: String(currentWeekInfo.year),
      weekNumber: String(currentWeekInfo.week),
    }),
    [selectedProjectId, viewingUserId, currentWeekInfo.year, currentWeekInfo.week]
  );

  // 현재 주차의 주간보고 조회
  const { data: reports, isLoading: isReportsLoading } = useWeeklyReports(currentWeekReportFilters);

  // 전체 주간보고 필터 메모이제이션 (주차별 상태 표시용)
  const allReportsFilters = useMemo(
    () => ({
      projectId: selectedProjectId || undefined,
      userId: viewingUserId,
      year: String(currentWeekInfo.year),
    }),
    [selectedProjectId, viewingUserId, currentWeekInfo.year]
  );

  // 해당 프로젝트의 전체 주간보고 조회 (주차별 상태 표시용)
  const { data: allReports } = useWeeklyReports(allReportsFilters);

  // 주차별 제출 상태 계산
  const weekSubmitStatuses = useMemo(() => {
    if (!allReports) return [];
    return allReports.map((report) => ({
      weekNumber: report.weekNumber,
      status: report.status as "DRAFT" | "SUBMITTED",
    }));
  }, [allReports]);

  // 현재 보고서 (있으면 첫 번째 것 사용)
  const currentReportId = reports && reports.length > 0 ? reports[0].id : null;
  const { data: currentReport, isLoading: isReportLoading } = useWeeklyReport(currentReportId);

  // 다른 사람의 보고서이거나 제출 완료된 보고서는 읽기 전용
  // currentUser 로딩 중이면 편집 가능으로 두고 API에서 소유권 검증 (읽기전용 오판 방지)
  const reportOwnerId = currentReport?.userId || selectedReport?.userId;
  const isOtherUser = currentUser?.id && reportOwnerId
    ? reportOwnerId !== currentUser.id
    : false;
  const isSubmitted = currentReport?.status === "SUBMITTED";
  const isReadOnly = isOtherUser || isSubmitted;

  // 자동 로드 데이터 필터 메모이제이션 (불필요한 쿼리 재실행 방지)
  const autoLoadFilters = useMemo(
    () => ({
      projectId: selectedProjectId,
      year: String(currentWeekInfo.year),
      weekNumber: String(currentWeekInfo.week),
    }),
    [selectedProjectId, currentWeekInfo.year, currentWeekInfo.week]
  );

  // 자동 로드 데이터 (이전 주차의 차주계획)
  const { data: autoLoadData } = useAutoLoadData(autoLoadFilters);

  // Mutations
  const createReport = useCreateWeeklyReport();
  const updateReport = useUpdateWeeklyReport();
  const createItem = useCreateReportItem();
  const updateItem = useUpdateReportItem();
  const deleteItem = useDeleteReportItem();
  const bulkCreateItems = useBulkCreateReportItems();

  // 프로젝트 변경 시 currentWeekInfo 업데이트 (선택된 보고서가 없을 때만)
  useEffect(() => {
    if (!selectedReport && selectedProject?.startDate) {
      const weekInfo = getProjectWeekInfo(new Date(), new Date(selectedProject.startDate));
      setCurrentWeekInfo(weekInfo);
    }
  }, [selectedProject?.id, selectedProject?.startDate, selectedReport]);

  // 보고서 변경 시 편집 상태 초기화
  useEffect(() => {
    setIssueEdited(false);
    setIssueContent("");
  }, [currentReportId]);

  // 표시할 이슈 내용 계산
  const displayIssueContent = issueEdited ? issueContent : (currentReport?.issueContent || "");

  // 주차 변경
  const changeWeek = (weekInfo: WeekInfo) => {
    setCurrentWeekInfo(weekInfo);
  };

  // 이번 주로 이동
  const goToCurrentWeek = () => {
    if (selectedProject?.startDate) {
      const weekInfo = getProjectWeekInfo(
        new Date(),
        new Date(selectedProject.startDate)
      );
      setCurrentWeekInfo(weekInfo);
    }
  };

  // 보고서 생성
  const handleCreateReport = async () => {
    if (!selectedProjectId || !currentUser) return;

    try {
      await createReport.mutateAsync({
        projectId: selectedProjectId,
        year: currentWeekInfo.year,
        weekNumber: currentWeekInfo.week,
        weekStart: currentWeekInfo.weekStart.toISOString(),
        weekEnd: currentWeekInfo.weekEnd.toISOString(),
      });
    } catch (error) {
      console.error("보고서 생성 실패:", error);
    }
  };

  // 임시저장
  const handleTempSave = async () => {
    if (!currentReportId) return;

    setSavingAction("temp");
    try {
      const contentToSave = issueEdited ? issueContent : (currentReport?.issueContent || "");
      await updateReport.mutateAsync({
        id: currentReportId,
        data: { issueContent: contentToSave },
      });
      toast.success("임시저장되었습니다.");
      setIssueEdited(false);
    } catch (error) {
      console.error("임시저장 실패:", error);
      toast.error("임시저장에 실패했습니다.");
    } finally {
      setSavingAction(null);
    }
  };

  // 제출 완료
  const handleSubmit = async () => {
    if (!currentReportId) return;

    setSavingAction("submit");
    try {
      await updateReport.mutateAsync({
        id: currentReportId,
        data: { status: "SUBMITTED" },
      });
      toast.success("제출되었습니다.");
    } catch (error) {
      console.error("제출 실패:", error);
      toast.error("제출에 실패했습니다.");
    } finally {
      setSavingAction(null);
    }
  };

  // 제출 취소
  const handleCancelSubmit = async () => {
    if (!currentReportId) return;

    setSavingAction("cancel");
    try {
      await updateReport.mutateAsync({
        id: currentReportId,
        data: { status: "DRAFT" },
      });
      toast.success("제출이 취소되었습니다.");
    } catch (error) {
      console.error("제출 취소 실패:", error);
      toast.error("제출 취소에 실패했습니다.");
    } finally {
      setSavingAction(null);
    }
  };

  // 전주 계획 불러오기
  const handleLoadPreviousPlan = async () => {
    if (!currentReportId || !autoLoadItems.length) return;

    try {
      const itemsToCreate = autoLoadItems.map((item, index) => ({
        sourcePlanId: item.id,
        resultState: "UNREPORTED",
        type: "PREVIOUS_RESULT" as ReportItemType,
        category: item.category as WorkCategory,
        title: item.title,
        description: item.description || undefined,
        targetDate: item.targetDate || undefined,
        remarks: item.remarks || undefined,
        isAdditional: false,
        isCompleted: false,
        progress: 0,
        linkedTaskId: item.linkedTaskId || undefined,
        linkedWbsId: item.linkedWbsId || undefined,
        order: previousItems.length + index,
      }));

      await bulkCreateItems.mutateAsync({
        reportId: currentReportId,
        items: itemsToCreate,
      });
      toast.success("전주 계획을 불러왔습니다.");
    } catch (error) {
      console.error("전주 계획 불러오기 실패:", error);
      toast.error("전주 계획 불러오기에 실패했습니다.");
    }
  };

  // AI 작성 모달 열기
  const openAiModal = (type: ReportItemType) => {
    setAiTargetType(type);
    setIsAiModalOpen(true);
  };

  // 항목 추가 모달 열기
  const openAddItemModal = (type: ReportItemType) => {
    setEditingItem({
      id: "",
      type,
      category: "DEVELOPMENT",
      title: "",
      description: null,
      targetDate: null,
      remarks: null,
      isAdditional: type === "PREVIOUS_RESULT",
      isCompleted: false,
      progress: 0,
      linkedTaskId: null,
      linkedWbsId: null,
      order: 0,
      reportId: currentReportId || "",
      createdAt: "",
      updatedAt: "",
    });
    setIsItemModalOpen(true);
  };

  // 항목 저장
  const handleSaveItem = async (item: Partial<WeeklyReportItem>) => {
    if (!currentReportId) return;

    try {
      const isEditing = editingItem?.id && editingItem.id !== "";

      if (isEditing) {
        await updateItem.mutateAsync({
          reportId: currentReportId,
          itemId: editingItem.id,
          data: {
            type: item.type as ReportItemType,
            category: item.category as WorkCategory,
            title: item.title || "",
            description: item.description || undefined,
            targetDate: item.targetDate || undefined,
            remarks: item.remarks || undefined,
            isAdditional: item.isAdditional,
            resultState: item.resultState,
            isCompleted: item.isCompleted,
            progress: item.progress,
            linkedTaskId: item.linkedTaskId || undefined,
            linkedWbsId: item.linkedWbsId === undefined ? undefined : item.linkedWbsId,
            effortDays: item.effortDays,
          },
        });
      } else {
        await createItem.mutateAsync({
          reportId: currentReportId,
          data: {
            type: item.type as ReportItemType,
            category: item.category as WorkCategory,
            title: item.title || "",
            description: item.description || undefined,
            targetDate: item.targetDate || undefined,
            remarks: item.remarks || undefined,
            isAdditional: item.isAdditional,
            resultState: item.resultState,
            isCompleted: item.isCompleted,
            progress: item.progress,
            linkedTaskId: item.linkedTaskId || undefined,
            linkedWbsId: item.linkedWbsId || undefined,
            effortDays: item.effortDays,
          },
        });
      }
      toast.success(isEditing ? "항목이 수정되었습니다." : "항목이 추가되었습니다.");
      setIsItemModalOpen(false);
      setEditingItem(null);
    } catch (error) {
      console.error("항목 저장 실패:", error);
      toast.error("항목 저장에 실패했습니다.");
    }
  };

  // 항목 수정 모달 열기
  const openEditItemModal = (item: WeeklyReportItem) => {
    setEditingItem(item);
    setIsItemModalOpen(true);
  };

  // 항목 삭제
  const handleDeleteItem = async (itemId: string) => {
    if (!currentReportId) return;

    try {
      await deleteItem.mutateAsync({
        reportId: currentReportId,
        itemId,
      });
    } catch (error) {
      console.error("항목 삭제 실패:", error);
      toast.error("항목 삭제에 실패했습니다.");
    }
  };

  // 전주 실적 완료 상태 인라인 토글
  const handleToggleComplete = async (itemId: string, completed: boolean) => {
    if (!currentReportId) return;

    try {
      await updateItem.mutateAsync({
        reportId: currentReportId,
        itemId,
        data: {
          resultState: completed ? "COMPLETED" : "IN_PROGRESS",
          isCompleted: completed,
          progress: completed ? 100 : 0,
        },
      });
    } catch (error) {
      console.error("완료 상태 변경 실패:", error);
      toast.error("완료 상태 변경에 실패했습니다.");
    }
  };

  // 전주 실적 항목들
  const previousItems = currentReport?.items?.filter(
    (item) => item.type === "PREVIOUS_RESULT"
  ) || [];

  if (isSubmitted) {
    for (const plan of currentReport.unreportedPlans ?? []) {
      previousItems.push({ ...plan, type: "PREVIOUS_RESULT", resultState: "UNREPORTED", isAdditional: false, progress: 0, isCompleted: false });
    }
  }

  // 차주 계획 항목들
  const nextItems = currentReport?.items?.filter(
    (item) => item.type === "NEXT_PLAN"
  ) || [];

  // 자동 로드 데이터
  const autoLoadItems = pairPlans(autoLoadData?.previousPlanItems ?? [], previousItems.filter(item => !item.isAdditional))
    .pairs.filter(pair => !pair.result).map(pair => pair.plan);
  const hasAutoLoadItems = !isReportLoading && !!currentReport && currentReport.id === currentReportId
    && !!currentUser?.id && currentReport.userId === currentUser.id && autoLoadItems.length > 0;

  // 전주 차주계획을 자동으로 전주 실적에 불러오기 (수동 클릭 불필요)
  const autoLoadedRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (
      !isReadOnly &&
      hasAutoLoadItems &&
      currentReportId &&
      !bulkCreateItems.isPending &&
      !autoLoadedRef.current.has(currentReportId)
    ) {
      autoLoadedRef.current.add(currentReportId);
      handleLoadPreviousPlan();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasAutoLoadItems, currentReportId, isReadOnly]);

  const isLoading = isReportsLoading || isReportLoading;

  return (
    <div className="space-y-6">
      {/* 헤더 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="p-2 hover:bg-muted rounded-lg transition-colors"
          >
            <Icon name="arrow_back" size="sm" />
          </button>
          <h2 className="text-lg font-bold text-foreground">주간 업무보고</h2>
          {currentReport && (
            <span
              className={`px-2 py-1 rounded-full text-xs font-medium ${
                REPORT_STATUS_MAP[currentReport.status].color
              }`}
            >
              {REPORT_STATUS_MAP[currentReport.status].label}
            </span>
          )}
          {/* 읽기 전용: 보고서 소유자 표시 */}
          {isReadOnly && selectedReport?.user && (
            <div className="flex items-center gap-2 px-3 py-1 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700">
              {selectedReport.user.avatar ? (
                <img
                  src={selectedReport.user.avatar}
                  alt={selectedReport.user.name || ""}
                  className="size-5 rounded-full object-cover"
                />
              ) : (
                <Icon name="person" size="xs" className="text-amber-600 dark:text-amber-400" />
              )}
              <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                {selectedReport.user.name || selectedReport.user.email}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-amber-200 dark:bg-amber-800 text-[10px] font-semibold text-amber-800 dark:text-amber-200">
                읽기 전용
              </span>
            </div>
          )}
        </div>

      </div>

      {/* 주차 선택 캐로셀 */}
      {selectedProject?.startDate && (
        <WeekCarousel
          currentWeekInfo={currentWeekInfo}
          projectStartDate={new Date(selectedProject.startDate)}
          weekSubmitStatuses={weekSubmitStatuses}
          onWeekChange={changeWeek}
          onGoToCurrentWeek={goToCurrentWeek}
        />
      )}

      {/* 로딩 중 */}
      {isLoading && (
        <div className="bg-card rounded-xl border border-border p-12 flex flex-col items-center justify-center">
          <Icon name="sync" className="animate-spin text-primary mb-3" size="lg" />
          <p className="text-muted-foreground text-sm">주간보고를 불러오는 중...</p>
        </div>
      )}

      {/* 보고서 미존재 시 */}
      {!isLoading && !currentReport && selectedProjectId && (
        <div className="bg-card rounded-xl border border-border p-8 text-center">
          <Icon
            name="description"
            size="xl"
            className="text-muted-foreground mb-4"
          />
          <p className="text-foreground mb-4">
            해당 주차의 주간보고가 없습니다.
          </p>
          {!isReadOnly && (
            <Button onClick={handleCreateReport} isLoading={createReport.isPending}>
              주간보고 작성 시작
            </Button>
          )}
        </div>
      )}

      {/* 보고서 존재 시 */}
      {currentReport && (
        <>
          {/* 전주 차주계획 자동 불러오기 중 표시 */}
          {!isReadOnly && hasAutoLoadItems && bulkCreateItems.isPending && (
            <div className="bg-sky-50 dark:bg-sky-900/20 rounded-lg p-4 flex items-center gap-2">
              <Icon name="sync" className="text-sky-500 animate-spin" size="sm" />
              <span className="text-sm text-sky-700 dark:text-sky-400">
                전주 차주계획 {autoLoadItems.length}건을 전주 실적으로 불러오는 중...
              </span>
            </div>
          )}

          {/* 2컬럼 그리드 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 왼쪽: 전주 실적 */}
            <div className="bg-card rounded-xl border border-border overflow-hidden">
              <div className="px-4 py-3 bg-muted border-b border-border">
                <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                  <Icon name="history" size="sm" className="text-primary" />
                  전주 실적
                </h3>
              </div>
              <div className="divide-y divide-border">
                {previousItems.length === 0 ? (
                  bulkCreateItems.isPending ? (
                    <div className="px-4 py-8 text-center text-muted-foreground">
                      <Icon name="sync" className="animate-spin text-primary mb-2" />
                      <p className="text-sm">전주 실적을 불러오는 중...</p>
                    </div>
                  ) : (
                    <div className="px-4 py-8 text-center text-muted-foreground">
                      등록된 업무가 없습니다.
                    </div>
                  )
                ) : (
                  previousItems.map((item) => (
                    <ReportItemRow
                      key={item.id}
                      item={item}
                      onEdit={() => openEditItemModal(item)}
                      onDelete={() => handleDeleteItem(item.id)}
                      onToggleComplete={(completed) => handleToggleComplete(item.id, completed)}
                      readOnly={isReadOnly}
                    />
                  ))
                )}
              </div>
              {/* 항목 추가 버튼 (읽기 전용일 때 숨김) */}
              {!isReadOnly && (
                <div className="border-t border-border p-3 flex gap-2">
                  <button
                    onClick={() => openAddItemModal("PREVIOUS_RESULT")}
                    className="flex-1 py-2 border-2 border-dashed border-border rounded-lg text-muted-foreground hover:border-primary hover:text-primary transition-colors flex items-center justify-center gap-2 text-sm"
                  >
                    <Icon name="add" size="sm" />
                    추가 업무 등록
                  </button>
                  <button
                    onClick={() => openAiModal("PREVIOUS_RESULT")}
                    className="px-4 py-2 bg-gradient-to-r from-primary to-purple-500 text-white rounded-lg hover:opacity-90 transition-opacity flex items-center gap-2 text-sm font-medium"
                  >
                    <Icon name="auto_awesome" size="sm" />
                    AI 작성
                  </button>
                </div>
              )}
            </div>

            {/* 오른쪽: 차주 계획 */}
            <div className="bg-card rounded-xl border border-border overflow-hidden">
              <div className="px-4 py-3 bg-muted border-b border-border">
                <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                  <Icon name="event_upcoming" size="sm" className="text-primary" />
                  차주 계획
                </h3>
              </div>
              <div className="divide-y divide-border">
                {nextItems.length === 0 ? (
                  <div className="px-4 py-8 text-center text-muted-foreground">
                    등록된 업무가 없습니다.
                  </div>
                ) : (
                  nextItems.map((item) => (
                    <ReportItemRow
                      key={item.id}
                      item={item}
                      onEdit={() => openEditItemModal(item)}
                      onDelete={() => handleDeleteItem(item.id)}
                      showProgress={false}
                      readOnly={isReadOnly}
                    />
                  ))
                )}
              </div>
              {/* 항목 추가 버튼 (읽기 전용일 때 숨김) */}
              {!isReadOnly && (
                <div className="border-t border-border p-3 flex gap-2">
                  <button
                    onClick={() => openAddItemModal("NEXT_PLAN")}
                    className="flex-1 py-2 border-2 border-dashed border-border rounded-lg text-muted-foreground hover:border-primary hover:text-primary transition-colors flex items-center justify-center gap-2 text-sm"
                  >
                    <Icon name="add" size="sm" />
                    계획 추가
                  </button>
                  <button
                    onClick={() => openAiModal("NEXT_PLAN")}
                    className="px-4 py-2 bg-gradient-to-r from-primary to-purple-500 text-white rounded-lg hover:opacity-90 transition-opacity flex items-center gap-2 text-sm font-medium"
                  >
                    <Icon name="auto_awesome" size="sm" />
                    AI 작성
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 이슈 섹션 */}
          <div className="bg-card rounded-xl border border-border p-4">
            <h3 className="text-lg font-bold text-foreground flex items-center gap-2 mb-4">
              <Icon name="warning" size="sm" className="text-warning" />
              이슈사항
            </h3>
            {isReadOnly ? (
              displayIssueContent ? (
                <div
                  className="prose prose-sm dark:prose-invert max-w-none min-h-[100px] text-foreground"
                  dangerouslySetInnerHTML={{ __html: displayIssueContent }}
                />
              ) : (
                <div className="min-h-[100px] flex items-center justify-center text-muted-foreground text-sm">
                  등록된 이슈사항이 없습니다.
                </div>
              )
            ) : (
              <RichTextEditor
                key={currentReportId}
                value={displayIssueContent}
                onChange={(val) => {
                  setIssueContent(val);
                  setIssueEdited(true);
                }}
                placeholder="이슈사항을 입력하세요..."
                minHeight={150}
              />
            )}
          </div>

          {/* 하단 액션 버튼 */}
          {!isOtherUser && (
            <div className="flex justify-end gap-3">
              {currentReport.status === "DRAFT" ? (
                <>
                  <Button
                    variant="outline"
                    onClick={handleTempSave}
                    isLoading={savingAction === "temp"}
                    disabled={savingAction !== null}
                  >
                    임시저장
                  </Button>
                  <Button
                    onClick={handleSubmit}
                    isLoading={savingAction === "submit"}
                    disabled={savingAction !== null}
                  >
                    제출 완료
                  </Button>
                </>
              ) : (
                <Button
                  variant="outline"
                  onClick={handleCancelSubmit}
                  isLoading={savingAction === "cancel"}
                  disabled={savingAction !== null}
                >
                  제출 취소
                </Button>
              )}
            </div>
          )}
        </>
      )}

      {/* 항목 추가/수정 모달 */}
      <ItemModal
        isOpen={isItemModalOpen}
        item={editingItem}
        onClose={() => {
          setIsItemModalOpen(false);
          setEditingItem(null);
        }}
        onSave={handleSaveItem}
        wbsPick={selectedProjectId && currentUser?.id ? { projectId: selectedProjectId, userId: currentUser.id, weekStart: toDay(currentWeekInfo.weekStart), weekEnd: toDay(currentWeekInfo.weekEnd) } : null}
      />

      {/* AI 작성 모달 */}
      {currentReportId && (
        <AiWriteModal
          isOpen={isAiModalOpen}
          onClose={() => setIsAiModalOpen(false)}
          reportId={currentReportId}
          targetType={aiTargetType}
          onItemsAdded={() => {
            // 데이터 갱신은 React Query가 자동으로 처리
          }}
        />
      )}
    </div>
  );
}

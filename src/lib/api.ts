/**
 * @file src/lib/api.ts
 * @description
 * API 호출을 위한 클라이언트 유틸리티입니다.
 * fetch를 래핑하여 타입 안전성과 에러 처리를 제공합니다.
 *
 * 초보자 가이드:
 * 1. **api 객체**: 각 리소스별 CRUD 메서드 제공
 * 2. **에러 처리**: 자동으로 에러 응답 처리
 * 3. **타입 안전성**: TypeScript 타입 제공
 *
 * @example
 * import { api } from '@/lib/api';
 *
 * // 프로젝트 목록 조회
 * const projects = await api.projects.list();
 *
 * // 프로젝트 생성
 * const newProject = await api.projects.create({ name: '새 프로젝트' });
 */

import { handleUnauthorized } from "@/lib/session";
import type { MoveChange, MoveTarget } from "@/lib/wbs/move-plan";

/** API 에러 클래스 */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** API 응답 처리 (401 이면 세션 만료로 보고 로그인 화면으로 보낸다) */
export async function handleResponse<T>(response: Response): Promise<T> {
  if (response.status === 401) handleUnauthorized();
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: "알 수 없는 오류" }));
    throw new ApiError(response.status, error.error || "요청 실패");
  }
  return response.json();
}

/** 기본 fetch 옵션 */
const defaultOptions: RequestInit = {
  headers: {
    "Content-Type": "application/json",
  },
  credentials: "include", // 쿠키 인증 정보 포함
};

/** GET 요청 */
async function get<T>(url: string, params?: Record<string, string | undefined>): Promise<T> {
  // undefined 값 필터링
  const filteredParams = params
    ? Object.fromEntries(Object.entries(params).filter(([_, v]) => v !== undefined && v !== null))
    : undefined;
  const searchParams = filteredParams && Object.keys(filteredParams).length > 0
    ? `?${new URLSearchParams(filteredParams as Record<string, string>)}`
    : "";
  const response = await fetch(`${url}${searchParams}`, {
    ...defaultOptions,
    method: "GET",
  });
  return handleResponse<T>(response);
}

/** POST 요청 */
async function post<T>(url: string, data?: unknown): Promise<T> {
  const response = await fetch(url, {
    ...defaultOptions,
    method: "POST",
    body: data ? JSON.stringify(data) : undefined,
  });
  return handleResponse<T>(response);
}

/** PATCH 요청 */
async function patch<T>(url: string, data?: unknown): Promise<T> {
  const response = await fetch(url, {
    ...defaultOptions,
    method: "PATCH",
    body: data ? JSON.stringify(data) : undefined,
  });
  return handleResponse<T>(response);
}

/** PUT 요청 */
async function put<T>(url: string, data?: unknown): Promise<T> {
  const response = await fetch(url, {
    ...defaultOptions,
    method: "PUT",
    body: data !== undefined ? JSON.stringify(data) : undefined,
  });
  return handleResponse<T>(response);
}

/** DELETE 요청 */
async function del<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    ...defaultOptions,
    method: "DELETE",
  });
  return handleResponse<T>(response);
}

// ============================================
// 타입 정의
// ============================================

/** TO-BE 설계 (GET /api/to-be) */
export interface ToBeAsIsRef {
  id: string;
  asIsManagementNo: string | null;
  taskName: string;
  majorCategory: string;
  middleCategory: string;
}
export interface ToBeItem {
  id: string;
  toBeManagementNo: string;
  majorCategory: string;
  middleCategory: string;
  taskName: string;
  changeType: "NEW" | "IMPROVE" | "KEEP" | "RETIRE";
  targetMethod: "SYSTEM" | "AUTO" | "POP" | "PDA" | "MANUAL";
  summary: string | null;
  priority: "HIGH" | "MEDIUM" | "LOW" | null;
  status: "DRAFT" | "REVIEW" | "CONFIRMED";
  sfrCodes: string[];
  order: number;
  asIsItems: ToBeAsIsRef[];
  wbsItems: ToBeWbsRef[];
  updatedAt: string;
}
/** TO-BE 에 연결된 WBS 작업 (3단계) */
export interface ToBeWbsRef {
  id: string;
  code: string;
  name: string;
  status: string;
  progress: number;
}
export interface ToBeData {
  overview: { id: string; author: string | null };
  items: ToBeItem[];
  asIsOptions: Array<ToBeAsIsRef & { currentMethod: string }>;
  sfrOptions: Array<{ code: string; label: string }>;
  wbsOptions: Array<{ id: string; code: string; name: string; level: string }>;
}
export type ToBeItemInput = Partial<Pick<ToBeItem, "majorCategory" | "middleCategory" | "taskName" | "changeType" | "targetMethod" | "summary" | "priority" | "status" | "sfrCodes">> & { asIsItemIds?: string[]; wbsItemIds?: string[] };

/** TO-BE AI 초안 제안 (POST /api/to-be/items/[id]/suggest, 4단계). 저장하지 않은 제안 */
export interface ToBeSuggestion {
  changeType: ToBeItem["changeType"];
  targetMethod: ToBeItem["targetMethod"];
  priority: ToBeItem["priority"];
  summary: string;
  sfrCodes: string[];
  fixes: Array<{ issue: string; solution: string }>;
  reason: string;
  droppedSfr: string[];
  interviewCount: number;
}

/** TO-BE Gap 분석 · 추적표 (GET /api/to-be/analysis, 3단계) */
export interface ToBeRowRef {
  id: string;
  no: string | null;
  taskName: string;
}
export interface ToBeAnalysis {
  gap: {
    asIsWithoutToBe: Array<ToBeRowRef & { middleCategory: string }>;
    unresolvedIssues: Array<{ key: string; title: string; state: "NO_FIX" | "OPEN" | "PARTIAL"; solution: string | null; asIs: ToBeRowRef[]; toBe: (ToBeRowRef & { changeType: ToBeItem["changeType"] }) | null }>;
    toBeWithoutSfr: Array<ToBeRowRef & { changeType: ToBeItem["changeType"] }>;
    toBeWithoutWbs: Array<ToBeRowRef & { changeType: ToBeItem["changeType"] }>;
    totals: { asIs: number; toBe: number; target: number };
  };
  trace: Array<{
    key: string;
    asIs: ToBeRowRef[];
    toBe: (ToBeRowRef & Pick<ToBeItem, "changeType" | "targetMethod" | "status"> & { needsImplementation: boolean }) | null;
    sfr: Array<{ code: string; label: string; total: number; applied: number; verified: number }>;
    wbs: ToBeWbsRef[];
  }>;
}

/** TO-BE 단위업무 설계 (GET /api/to-be/items/[id]) */
export interface ToBeIssueFix {
  id?: string;
  asIsIssueId: string | null;
  issueTitle: string;
  solution: string;
  result: "RESOLVED" | "PARTIAL" | "OPEN";
}
export interface ToBeProcessStep {
  id?: string;
  step?: number;
  name: string;
  owner: string | null;
  system: string | null;
  input: string | null;
  output: string | null;
  remarks: string | null;
}
export interface ToBeDesign {
  item: ToBeItem & { projectId: string; asIsItems: Array<ToBeAsIsRef & { currentMethod: string }>; fixes: ToBeIssueFix[]; processes: ToBeProcessStep[]; flowChartData: unknown; swimlaneData: unknown };
  issueCandidates: Array<{ id: string; title: string; issueType: string; priority: string | null; suggestedFix: string | null; asIsItemId: string; asIsLabel: string }>;
  asIsFlows: Array<{ asIsItemId: string; asIsLabel: string; flowChartData: unknown; swimlaneData: unknown }>;
  sfrProgress: Array<{ code: string; label: string; total: number; applied: number; verified: number }>;
}
export interface ToBeDesignInput {
  fixes?: ToBeIssueFix[];
  processes?: ToBeProcessStep[];
  flowChartData?: unknown;
  swimlaneData?: unknown;
}

/** 대시보드 상단 프로젝트 한눈에 (GET /api/dashboard/project-pulse) — src/lib/dashboard/project-pulse.ts 와 같은 모양 */
export interface PulseCounts {
  tasks: number;
  customerRequirements: number;
  fieldIssues: number;
  discussionItems: number;
  issues: number;
  interviews: number;
  meetingMinutes: number;
}
export interface ProjectPulse {
  today: PulseCounts;
  totals: PulseCounts;
  open: { fieldIssues: number; discussionItems: number; issues: number; customerRequirements: number; tasks: number };
  urgent: Array<{ kind: "WBS" | "ISSUE" | "DISCUSSION" | "FIELD_ISSUE" | "MILESTONE"; title: string; code: string | null; due: string | null; daysLeft: number | null; href: string }>;
  urgentCount: number;
  trend: Array<{ date: string; count: number }>;
  todaySchedules: Array<{ title: string; type: string }>;
}

/** 메뉴 그룹 · 배치 트리 (GET /api/menu/tree) */
export interface MenuTreeCategory {
  code: string;
  label: string;
  icon: string | null;
  sortOrder: number;
  isActive: boolean;
  menus: Array<{ menuCode: string; sortOrder: number }>;
}

/** 내 메뉴 권한 (GET /api/menu/me) — allowedMenus=null 이면 전부 허용(ADMIN) */
export interface MyMenuAccess {
  role: string;
  allowedMenus: string[] | null;
}

/** 즐겨찾기 폴더 (GET /api/menu/favorites/folders) */
export interface MenuFavoriteFolders {
  folders: Array<{ id: string; name: string; sortOrder: number }>;
  assignments: Array<{ menuCode: string; folderId: string }>;
}

/** 프로젝트 타입 */
export interface Project {
  id: string;
  name: string;
  description?: string;
  status: "PLANNING" | "ACTIVE" | "ON_HOLD" | "COMPLETED" | "CANCELLED";
  startDate?: string;
  endDate?: string;
  progress: number;
  createdAt: string;
  updatedAt: string;
  ownerId: string;
  owner?: {
    id: string;
    name?: string;
    email: string;
    avatar?: string;
  };
  teamMembers?: TeamMember[];
  _count?: {
    tasks: number;
    requirements: number;
  };
}

/** 태스크 타입 */
export interface Task {
  id: string;
  title: string;
  description?: string;
  status: "PENDING" | "IN_PROGRESS" | "HOLDING" | "DELAYED" | "COMPLETED" | "CANCELLED";
  priority: "LOW" | "MEDIUM" | "HIGH";
  progress: number;    // 진행률 0-100
  startDate?: string;  // 계획 시작일
  dueDate?: string;    // 계획 마감일
  actualStartDate?: string;  // 실제 시작일
  actualEndDate?: string;    // 실제 마감일
  order: number;
  flowX: number;       // 플로우 캔버스 X 좌표
  flowY: number;       // 플로우 캔버스 Y 좌표
  createdAt: string;
  updatedAt: string;
  projectId: string;
  creatorId: string;
  requirementId?: string | null; // 연결된 요구사항 ID
  /** 주 담당자 ID (이 태스크가 누구의 것인지) */
  assigneeId?: string | null;
  /** 주 담당자 정보 */
  assignee?: {
    id: string;
    name?: string;
    email?: string;
    avatar?: string;
  } | null;
  /** 부 담당자 목록 (다중 담당자, 협업자) */
  assignees?: {
    id: string;
    name?: string;
    email?: string;
    avatar?: string;
  }[];
  creator?: {
    id: string;
    name?: string;
  };
  /** 연결된 요구사항 정보 */
  requirement?: {
    id: string;
    code?: string;
    title: string;
    status: string;
    priority: string;
  } | null;
  /** 연결된 WBS 항목 ID */
  wbsItemId?: string | null;
  /** 연결된 WBS 항목 정보 */
  wbsItem?: {
    id: string;
    code?: string;
    name: string;
    level: string;
  } | null;
  /** 재촉 목록 */
  nudges?: {
    id: string;
    message?: string | null;
    createdAt: string;
    nudger: {
      id: string;
      name?: string;
      avatar?: string;
    };
  }[];
}

/** 요구사항 타입 */
export interface Requirement {
  id: string;
  code?: string;
  title: string;
  description?: string;
  category?: string;
  oneDriveLink?: string;
  status: "DRAFT" | "APPROVED" | "REJECTED" | "IMPLEMENTED";
  priority: "MUST" | "SHOULD" | "COULD" | "WONT";
  requestDate: string;
  dueDate?: string;
  isDelayed: boolean;
  createdAt: string;
  updatedAt: string;
  projectId: string;
  requesterId?: string;
  requester?: {
    id: string;
    name?: string;
    email: string;
    avatar?: string;
  };
  assigneeId?: string;
  assignee?: {
    id: string;
    name?: string;
    email: string;
    avatar?: string;
  };
  /** 연결된 태스크 목록 */
  tasks?: {
    id: string;
    title: string;
    status: string;
    priority: string;
  }[];
  /** 연결된 태스크 개수 */
  _count?: {
    tasks: number;
  };
}

/** 휴무/일정 타입 */
export interface Holiday {
  id: string;
  title: string;
  description?: string;
  date: string;
  endDate?: string;
  type: string;
  isAllDay: boolean;
  startTime?: string;
  endTime?: string;
  createdAt: string;
  updatedAt: string;
  projectId?: string;
  userId?: string;
  project?: {
    id: string;
    name: string;
  };
  user?: {
    id: string;
    name?: string;
    email: string;
    avatar?: string;
  };
}

/** 팀 멤버 타입 */
export interface TeamMember {
  id: string;
  role: "OWNER" | "MANAGER" | "MEMBER";
  customRole?: string; // 커스텀 역할명 (예: PMO, 프로젝트 총괄 등)
  department?: string; // 부서 (예: 개발팀, 기획팀, 디자인팀 등)
  position?: string;   // 직급 (예: 사원, 대리, 과장, 차장, 부장 등)
  joinedAt: string;
  createdAt: string;
  updatedAt: string;
  projectId: string;
  userId: string;
  user?: {
    id: string;
    name?: string;
    email: string;
    avatar?: string;
  };
}

/** 소속 타입 */
export type Affiliation = "CLIENT" | "DEVELOPER" | "CONSULTING" | "OUTSOURCING" | "OTHER";

/** 사용자 타입 */
export interface User {
  id: string;
  email: string;
  name?: string;
  avatar?: string;
  role: "ADMIN" | "USER" | "GUEST";
  affiliation?: Affiliation | null;
  createdAt: string;
}

/** 이슈 타입 */
export interface Issue {
  id: string;
  code?: string;
  title: string;
  description?: string;
  category: "BUG" | "IMPROVEMENT" | "QUESTION" | "FEATURE" | "DOCUMENTATION" | "OTHER";
  status: "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED" | "WONT_FIX";
  priority: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  type: "FUNCTIONAL" | "NON_FUNCTIONAL";  // 유형 (기능/비기능)
  resolution?: string;  // 처리내용 (해결 방법이나 조치 사항)
  /** 고객 진행보고 칸: 문제 영역 · 영향 · 막힌 작업 · 해결책 · 권장안 · 고객사 결정 */
  areaId?: string | null;
  impact?: string | null;
  blockedWbsIds?: string[];
  solutions?: Solution[] | null;
  recommendedKey?: string | null;
  needsCustomerDecision?: boolean;
  decisionDueDate?: string | null;
  chosenKey?: string | null;
  reportDate: string;
  dueDate?: string;
  resolvedDate?: string;
  isDelayed: boolean;
  createdAt: string;
  updatedAt: string;
  projectId: string;
  reporterId?: string;
  reporter?: {
    id: string;
    name?: string;
    email: string;
    avatar?: string;
  };
  assigneeId?: string;
  assignee?: {
    id: string;
    name?: string;
    email: string;
    avatar?: string;
  };
}

/** WBS 레벨 타입 */
export type WbsLevel = "LEVEL1" | "LEVEL2" | "LEVEL3" | "LEVEL4";

/** WBS 항목 타입 (계층형 구조) */
export interface WbsItem {
  id: string;
  code: string;
  name: string;
  description?: string;
  level: WbsLevel;
  levelNumber: number; // 1, 2, 3, 4
  order: number;
  status: "PENDING" | "IN_PROGRESS" | "HOLDING" | "COMPLETED" | "CANCELLED";
  progress: number;
  startDate?: string;
  endDate?: string;
  /** 실제 시작일 */
  actualStartDate?: string;
  /** 실제 종료일 */
  actualEndDate?: string;
  weight: number;
  /** 산출물명 */
  deliverableName?: string;
  /** 산출물 링크 (URL) */
  deliverableLink?: string;
  createdAt: string;
  updatedAt: string;
  projectId: string;
  parentId?: string;
  hasChildren: boolean;
  /** 담당자 목록 */
  assignees?: {
    id: string;
    name?: string;
    avatar?: string;
  }[];
  /** 자식 항목 (트리 구조) */
  children?: WbsItem[];
  /** 부모 항목 정보 */
  parent?: {
    id: string;
    code: string;
    name: string;
    level: WbsLevel;
  };
}

/** WBS 담당자별 통계 타입 */
export interface WbsAssigneeStat {
  id: string;
  name: string;
  email?: string;
  avatar?: string;
  total: number;
  completed: number;
  inProgress: number;
  pending: number;
  totalProgress: number;
  avgProgress: number;
  completionRate: number;
}

/** WBS 전체 통계 응답 타입 */
export interface WbsStats {
  assignees: WbsAssigneeStat[];
  total: {
    total: number;
    completed: number;
    inProgress: number;
    pending: number;
    delayed: number; // 지연건수 (종료일이 지났는데 완료되지 않은 업무)
    totalProgress: number; // 전체 항목의 진행률 합계 (평균 진행률 계산용)
  };
  projectCount: number;
}

/** WBS 일정 통계 응답 타입 (엑셀 WBS 산식 기준) */
export interface WbsScheduleStats {
  project: {
    id: string;
    name: string;
    startDate?: string;
    endDate?: string;
  };
  schedule: {
    totalDays: number;           // 총 일수
    weekendDays: number;         // 주말 일수
    holidayCount: number;        // 휴일 수
    workingDays: number;         // 작업일 수
    elapsedDays: number;         // 경과 일수 (총)
    remainingDays: number;       // 남은 일수 (총)
    elapsedWorkingDays: number;  // 경과 작업일
    remainingWorkingDays: number; // 남은 작업일
    expectedProgress: number;    // 기대 진행률 (일정 기준)
  } | null;
  wbs: {
    total: number;
    completed: number;
    inProgress: number;
    delayed: number;
    plannedProgress: number;     // 계획 진척률 (대분류별 기간경과비율×가중치 합계)
    actualProgress: number;      // 실적 진척률 (대분류별 가중치×평균진행률 합계)
    delayRate: number;           // 지연율 (계획 - 실적, 양수면 지연)
    achievementRate: number;     // 달성률 (실적 / 계획 × 100)
    totalWeight: number;         // 가중치 합계 (100이어야 정상)
  } | null;
  message?: string;
}

/** 이슈 카테고리별 통계 */
export interface IssueCategoryStat {
  category: string;
  label: string;
  resolved: number;
  unresolved: number;
  total: number;
}

/** 이슈 전체 통계 응답 타입 */
export interface IssueStats {
  categories: IssueCategoryStat[];
  total: {
    total: number;
    resolved: number;
    unresolved: number;
    open: number;
    inProgress: number;
    closed: number;
  };
  projectCount: number;
}

/** 요구사항 담당자별 통계 */
export interface RequirementAssigneeStat {
  id: string;
  name: string;
  email?: string;
  avatar?: string;
  total: number;
  draft: number;
  approved: number;
  rejected: number;
  implemented: number;
  completionRate: number;
}

/** 요구사항 상태별 분포 */
export interface RequirementStatusDist {
  status: string;
  label: string;
  count: number;
  color: string;
}

/** 요구사항 전체 통계 응답 타입 */
export interface RequirementStats {
  assignees: RequirementAssigneeStat[];
  statusDistribution: RequirementStatusDist[];
  total: {
    total: number;
    draft: number;
    approved: number;
    rejected: number;
    implemented: number;
  };
  projectCount: number;
}

/** AI 페르소나 타입 */
export interface AiPersona {
  id: string;
  userId: string;
  name: string;
  description?: string;
  icon?: string;
  systemPrompt: string;
  isDefault: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/** 핀포인트 타입 (삼각형 마커) */
export interface Pinpoint {
  id: string;
  name: string;
  description?: string | null;
  date: string;
  color: string;
  projectId: string;
  rowId: string;
  row?: {
    id: string;
    name: string;
    color: string;
  };
  project?: {
    id: string;
    name: string;
  };
  createdAt: string;
  updatedAt: string;
}

/** 마일스톤 상태 타입 */
export type MilestoneStatus = "PENDING" | "IN_PROGRESS" | "COMPLETED" | "DELAYED";

/** 타임라인 행 타입 */
export interface TimelineRow {
  id: string;
  name: string;
  color: string;
  order: number;
  isDefault: boolean;
  projectId: string;
  /** 부모 행 ID (null이면 최상위 행) */
  parentId?: string | null;
  /** 부모 행 정보 */
  parent?: TimelineRow | null;
  /** 자식 행들 (계층 구조) */
  children?: TimelineRow[];
  milestones?: Milestone[];
  createdAt: string;
  updatedAt: string;
}

/** 마일스톤 타입 (기간 막대 형태) */
export interface Milestone {
  id: string;
  name: string;
  description?: string | null;
  startDate: string;    // 시작일
  endDate: string;      // 종료일
  status: MilestoneStatus;
  color: string;
  order: number;
  projectId: string;
  rowId?: string | null;  // 타임라인 행 ID
  row?: {
    id: string;
    name: string;
    color: string;
  } | null;
  project?: {
    id: string;
    name: string;
    startDate?: string | null;
    endDate?: string | null;
  };
  createdAt: string;
  updatedAt: string;
}

/** 업무 카테고리 타입 */
export type WorkCategory = "DOCUMENT" | "ANALYSIS" | "DEVELOPMENT" | "DESIGN" | "SUPPORT" | "MEETING" | "REVIEW" | "OTHER";

/** 주간보고 상태 타입 */
export type ReportStatus = "DRAFT" | "SUBMITTED";

/** 주간보고 항목 타입 */
export type ReportItemType = "PREVIOUS_RESULT" | "NEXT_PLAN";

/** 주간보고 항목 타입 */
export interface WeeklyReportItem {
  sourcePlanId?: string | null;
  resultState?: string | null;
  id: string;
  type: ReportItemType;
  category: WorkCategory;
  title: string;
  description?: string | null;
  targetDate?: string | null;
  remarks?: string | null;
  isAdditional: boolean;
  isCompleted: boolean;
  progress: number;
  linkedTaskId?: string | null;
  linkedWbsId?: string | null;
  /** 공수(일) — 추가 업무용 */
  effortDays?: number | null;
  order: number;
  reportId: string;
  createdAt: string;
  updatedAt: string;
  linkedTask?: {
    id: string;
    title: string;
    status: string;
    priority: string;
  } | null;
  linkedWbs?: {
    id: string;
    code: string;
    name: string;
    level: WbsLevel;
  } | null;
}

/** 주간보고 타입 */
export interface WeeklyReport {
  id: string;
  year: number;
  weekNumber: number;
  weekStart: string;
  weekEnd: string;
  issueContent?: string | null;
  status: ReportStatus;
  createdAt: string;
  updatedAt: string;
  submittedAt?: string | null;
  userId: string;
  projectId: string;
  user?: {
    id: string;
    name?: string | null;
    email: string;
    avatar?: string | null;
  };
  project?: {
    id: string;
    name: string;
  };
  items?: WeeklyReportItem[];
  unreportedPlans?: WeeklyReportItem[];
}

/** 자동 로드 데이터 타입 (전주계획 + 완료된 Task) */
export interface AutoLoadData {
  previousPlanItems: WeeklyReportItem[];
  completedTasks: {
    id: string;
    title: string;
    status: string;
    completedAt: string | null;
    assigneeId?: string | null;
  }[];
}

/** 멤버별 요약 데이터 */
export interface MemberSummaryData {
  memberId: string;
  memberName: string;
  previousResults: {
    category: string;
    title: string;
    description?: string;
    resultState?: string | null;
    isCompleted: boolean;
    progress: number;
  }[];
  nextPlans: {
    category: string;
    title: string;
    description?: string;
    targetDate?: string;
  }[];
}

/** 고객요구사항 적용여부 상태 타입 (필독 가이드 기준) */
export type ApplyStatus = "REVIEWING" | "APPROVED" | "REJECTED" | "IN_DEVELOPMENT" | "APPLIED" | "HOLD";

/** 현업이슈 상태 타입 (필독 가이드 기준) */
export type FieldIssueStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "WONT_FIX" | "CLOSED" | "PENDING" | "COMPLETED";

/** 현업이슈 타입 */
export interface FieldIssue {
  id: string;
  sequence: number;           // 순번
  code: string;              // 이슈번호 (IS0001)
  category?: string | null;  // 업무구분
  title: string;             // 이슈관리명
  description?: string | null; // 이슈 설명
  registeredDate?: string | null; // 등록일
  issuer?: string | null;    // 이슈어 (보고자)
  requirementCode?: string | null; // 요구사항 번호
  assignee?: string | null;  // 담당자
  status: FieldIssueStatus;  // 상태
  targetDate?: string | null; // 타겟일
  completedDate?: string | null; // 완료일
  proposedSolution?: string | null; // 제안된 해결 방안
  finalSolution?: string | null; // 최종 적용된 방안
  remarks?: string | null;   // 참고/비고
  createdAt: string;
  updatedAt: string;
  projectId: string;
  project?: {
    id: string;
    name: string;
  };
}

/** 현업이슈 임포트 결과 타입 */
export interface FieldIssueImportResult {
  success: boolean;
  message: string;
  stats: {
    total: number;
    created: number;
    skipped: number;
    errors: string[];
  };
}

/** 인터뷰 이관 상태 타입 */
export type InterviewTransferStatus = "NOT_TRANSFERRED" | "TRANSFERRED";

/** 인터뷰 이관 유형 타입 */
export type InterviewTransferType = "CUSTOMER_REQUIREMENT" | "FIELD_ISSUE" | "DISCUSSION_ITEM";

/** 인터뷰 타입 */
export interface Interview {
  id: string;
  sequence: number;                 // 순번
  code: string;                    // 인터뷰 코드 (IV0001)
  title: string;                   // 인터뷰 제목
  interviewDate: string;           // 인터뷰 일자
  interviewer?: string | null;     // 인터뷰 진행자
  interviewee?: string | null;     // 인터뷰 대상자
  category?: string | null;        // 업무영역 (생산, 구매, 자재 등)
  currentProcess?: string | null;  // 1. 현재 운영 방식 (AS-IS)
  painPoints?: string | null;      // 2. 문제점
  desiredResults?: string | null;  // 3. 원하는 결과 (TO-BE)
  technicalConstraints?: string | null; // 4. 기술적 제약
  questions?: string | null;       // 5. 궁금한 점
  transferStatus: InterviewTransferStatus; // 이관 상태
  transferredTo?: string | null;   // 이관된 항목 코드
  transferredType?: InterviewTransferType | null; // 이관 유형
  transferredAt?: string | null;   // 이관 일시
  remarks?: string | null;         // 참고/비고
  createdAt: string;
  updatedAt: string;
  projectId: string;
  project?: {
    id: string;
    name: string;
  };
}

/** 회의록 추진현황 (src/lib/meeting-minutes.ts MEETING_ITEM_STATUSES) */
export type MeetingItemStatus = "PLANNED" | "IN_PROGRESS" | "DONE" | "HOLD";

/** 회의록 내용 항목 */
export interface MeetingMinuteItem {
  id: string;
  sortOrder: number;
  content: string;              // 내용 (여러 줄)
  assignee?: string | null;     // 담당자
  dueDate?: string | null;      // 일정 (자유 입력)
  status: MeetingItemStatus;    // 추진현황
  minuteId: string;
}

/** 회의록 */
export interface MeetingMinute {
  id: string;
  sequence: number;
  code: string;                 // 문서번호 (YYYYMMDD-NNN)
  title: string;                // 회의 목적
  meetingDate: string;          // 일자
  startTime?: string | null;    // 시작 시간 (HH:mm)
  endTime?: string | null;      // 종료 시간 (HH:mm)
  location?: string | null;     // 장소
  author?: string | null;       // 작성자
  attendees?: string | null;    // 참석자
  remarks?: string | null;      // 비고
  createdAt: string;
  updatedAt: string;
  projectId: string;
  items: MeetingMinuteItem[];
}

/** 회의록 생성/수정 입력 (items 를 보내면 전체 교체) */
export interface MeetingMinuteInput {
  title?: string;
  meetingDate?: string;
  startTime?: string;
  endTime?: string;
  location?: string;
  author?: string;
  attendees?: string;
  remarks?: string;
  items?: Array<{ content: string; assignee?: string; dueDate?: string; status?: MeetingItemStatus }>;
}

/** 회의록 AI 분석 결과 (src/lib/meeting-minutes-analysis.ts MeetingAnalysisResult 와 같은 모양) */
export interface MeetingAnalysisResult {
  summary: string;              // 요약
  commentary: string;           // 해설
  contradictions: Array<{ title: string; detail: string; items: number[] }>; // 논리적 모순 (items: 근거 항목 번호, 1부터)
  actionItems: Array<{ task: string; assignee: string | null; dueDate: string | null; items: number[] }>; // 액션 항목
  followUps: Array<{ question: string; reason: string; items: number[] }>; // 추가 확인 필요
}

/** 회의록 AI 분석 상태 (GET/POST /api/meeting-minutes/[id]/analysis) */
export interface MeetingMinuteAnalysis {
  status: "RUNNING" | "DONE" | "ERROR";
  error: string | null;
  result: MeetingAnalysisResult | null; // 다시 분석 중에도 이전 결과가 남아 있다
  stale: boolean;               // 분석 뒤 회의록 내용이 바뀜
  model: string | null;         // 사용한 AI
  requestedByName: string | null;
  startedAt: string;
  completedAt: string | null;
}

/** 회의록 엑셀 가져오기 결과 */
export interface MeetingMinuteImportResult {
  success: boolean;
  message: string;
  created: Array<{ code: string; title: string; sheet: string; via: "양식" | "AI" }>;
  skipped: string[];
  errors: string[];
}

/** 음성 공통 파이프라인 녹음 종류 */
export type VoiceKind = "meeting" | "interview" | "requirement" | "reference";

/** 음성 파이프라인 요구사항 초안 */
export interface VoiceRequirementDraft {
  functionName: string;
  content: string;
  category: string | null;
  requester: string | null;
  solution: string | null;
}

/** 음성 파이프라인 종류별 정리 결과 */
export type VoiceDraft =
  | { kind: "meeting"; minute: VoiceMeetingDraft }
  | { kind: "interview"; interview: VoiceInterviewDraft }
  | { kind: "requirement"; requirements: VoiceRequirementDraft[] }
  | { kind: "reference"; reference: { title: string; summary: string; keyPoints: string[] } };

/** 음성 파이프라인 작업 상태 (GET /api/voice-intake/[jobId]) */
export interface VoiceIntakeStatus {
  id: string;
  kind: VoiceKind;
  stage: "uploading" | "transcribing" | "structuring" | "done" | "error";
  fileName: string;
  size: number;
  /** 전사 방식: quality(고품질 + 용어 힌트) · diarize(화자 구분) */
  mode: "quality" | "diarize";
  /** 쓴 용어 힌트 (없으면 빈 문자열) */
  hint: string;
  progress: { done: number; total: number } | null;
  transcript: string | null;
  draft: VoiceDraft | null;
  error: string | null;
  documentId: string | null;
}

/** 음성 파이프라인 회의록 초안 (전사문 → 회의록) */
export interface VoiceMeetingDraft {
  title: string;
  meetingDate: string;
  startTime: string | null;
  endTime: string | null;
  location: string | null;
  author: string | null;
  attendees: string | null;
  items: Array<{ content: string; assignee?: string; dueDate?: string; status: MeetingItemStatus }>;
}

/** 음성 파이프라인 인터뷰 초안 (전사문 → 인터뷰 5가지 항목) */
export interface VoiceInterviewDraft {
  title: string;
  interviewDate: string;
  interviewer: string | null;
  interviewee: string | null;
  category: string | null;
  currentProcess: string | null;
  painPoints: string | null;
  desiredResults: string | null;
  technicalConstraints: string | null;
  questions: string | null;
}

/** 고객요구사항 타입 */
export interface CustomerRequirement {
  id: string;
  sequence: number;         // 순번
  code: string;            // 관리번호 (RQIT_00001)
  category?: string | null; // 업무구분
  functionName: string;    // 기능명
  content: string;         // 요구사항 내용
  requestDate?: string | null; // 요청일자
  requester?: string | null;   // 요청자
  solution?: string | null;    // 적용방안
  applyStatus: ApplyStatus;    // 적용여부
  remarks?: string | null;     // 비고
  toBeCode?: string | null;    // To-Be 관리번호 (요구 번호 SFR-001 · INR-008 또는 TO-BE 번호 TB-045, 쉼표로 여러 개)
  /** To-Be 관리번호로 찾은 TO-BE 변화 유형 (목록 API 가 붙임, 저장하지 않음) */
  changeTypes?: ("NEW" | "IMPROVE" | "KEEP" | "RETIRE")[];
  completeDate?: string | null; // 요청처리완료 일자
  createdAt: string;
  updatedAt: string;
  projectId: string;
  project?: {
    id: string;
    name: string;
  };
}

/** 고객요구사항 임포트 결과 타입 */
export interface CustomerRequirementImportResult {
  success: boolean;
  message: string;
  stats: {
    total: number;
    created: number;
    skipped: number;
    errors: string[];
  };
}

/** 문서 종류 */
export type DocumentCategory =
  | "SPECIFICATION"
  | "MANUAL"
  | "MEETING"
  | "REPORT"
  | "CONTRACT"
  | "TEMPLATE"
  | "REFERENCE"
  | "OTHER";

/** 문서 소스 타입 */
export type DocumentSourceType =
  | "ONEDRIVE"
  | "GOOGLE"
  | "SERVER_UPLOAD"
  | "EXTERNAL_LINK";

/** 문서함 타입 */
export interface Document {
  id: string;
  name: string;
  description?: string | null;
  category: DocumentCategory;
  version?: string | null;
  sourceType: DocumentSourceType;
  url?: string | null;
  filePath?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
  mimeType?: string | null;
  tags: string[];
  isFavorite: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
  projectId: string;
  project?: {
    id: string;
    name: string;
  };
  createdById: string;
  createdBy?: {
    id: string;
    name?: string | null;
    email: string;
    avatar?: string | null;
  };
}

/** 주간보고 취합(Summary) 타입 */
export interface WeeklySummary {
  id: string;
  year: number;
  weekNumber: number;
  weekStart: string;
  weekEnd: string;
  title: string;
  memberIds: string[];
  reportIds: string[];
  memberSummaries?: MemberSummaryData[] | null;
  llmSummary?: string | null;
  llmInsights?: string | null;
  llmAnalyzedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  projectId: string;
  createdById: string;
  createdBy?: {
    id: string;
    name?: string | null;
    email: string;
    avatar?: string | null;
  };
  project?: {
    id: string;
    name: string;
  };
}

/** 설비 타입 */
export type EquipmentType =
  // 절곡 라인 (LBC 신규)
  | "BENDING_FUSION"
  | "BENDING"
  | "AMR"
  // 현행 라인
  | "FUSION"
  | "EDGE"
  | "SURFACE_TREATMENT"
  // 검사
  | "VISION_INSPECTION"
  | "INSPECTION"
  // 연계 장치
  | "PLC"
  | "OPC_SERVER"
  | "BARCODE_PRINTER"
  | "PRINTER"
  | "SCANNER"
  | "PDA"
  | "PC"
  // 일반
  | "MACHINE"
  | "DEVICE"
  | "CONVEYOR"
  | "OTHER";

/** 설비 상태 */
export type EquipmentStatus = "ACTIVE" | "MAINTENANCE" | "INACTIVE" | "BROKEN" | "RESERVED";

/** 시스템 종류 */
export type SystemType = "WINDOWS_XP" | "WINDOWS_10" | "WINDOWS_11" | "LINUX" | "OTHER";

/** 속성 값 타입 */
export type PropertyValueType = "TEXT" | "NUMBER" | "DATE" | "BOOLEAN";

/** 연결 타입 */
export type ConnectionType = "FLOW" | "SIGNAL" | "POWER" | "DEPENDENCY" | "OTHER";

/** 설비 타입 */
export interface Equipment {
  id: string;
  projectId: string;
  code: string;
  name: string;
  type: EquipmentType;
  status: EquipmentStatus;
  positionX: number;
  positionY: number;
  description?: string | null;
  location?: string | null;
  lineCode?: string | null;
  divisionCode?: string | null;
  imageUrl?: string | null;
  manufacturer?: string | null;
  modelNumber?: string | null;
  serialNumber?: string | null;
  purchaseDate?: string | null;
  warrantyEndDate?: string | null;
  ipAddress?: string | null;
  portNumber?: number | null;
  isLogTarget: boolean;
  isInterlockTarget: boolean;
  isBarcodeEnabled: boolean;
  logCollectionPath?: string | null;
  systemType?: SystemType | null;
  createdAt: string;
  updatedAt: string;
  properties?: EquipmentProperty[];
  connectionsFrom?: EquipmentConnection[];
  connectionsTo?: EquipmentConnection[];
}

/** 설비 속성 타입 */
export interface EquipmentProperty {
  id: string;
  key: string;
  value: string;
  valueType: PropertyValueType;
  unit?: string | null;
  order: number;
  equipmentId: string;
  createdAt: string;
  updatedAt: string;
}

/** 설비 연결 타입 */
export interface EquipmentConnection {
  id: string;
  label?: string | null;
  type: ConnectionType;
  color?: string | null;
  animated: boolean;
  order: number;
  sourceHandle?: string | null; // React Flow 출발 핸들 (top, right, bottom, left)
  targetHandle?: string | null; // React Flow 도착 핸들 (top, right, bottom, left)
  fromEquipmentId: string;
  toEquipmentId: string;
  createdAt: string;
  updatedAt: string;
  fromEquipment?: {
    id: string;
    code: string;
    name: string;
  };
  toEquipment?: {
    id: string;
    code: string;
    name: string;
  };
}

/** 태스크 연결 타입 (플로우 차트용) */
export interface TaskConnection {
  id: string;
  label?: string | null;
  type: string; // "FLOW", "DEPENDENCY" 등
  color?: string | null;
  animated: boolean;
  sourceHandle?: string | null; // top, right, bottom, left
  targetHandle?: string | null;
  fromTaskId: string;
  toTaskId: string;
  projectId: string;
  createdAt: string;
  updatedAt: string;
  fromTask?: {
    id: string;
    title: string;
    status: string;
  };
  toTask?: {
    id: string;
    title: string;
    status: string;
  };
}

// ============================================
// 진도 리스크 타입 import & 재export
// ============================================
import type {
  ProgressTask,
  ProgressTaskAssignee,
} from "@/app/dashboard/progress-risk/types";

export type {
  ProgressTask,
  ProgressTaskAssignee,
};

import type { StageCategory } from "@/lib/stage-categories";
import type { ProgressRole, ReportResponse, ProgressSettings, ProgressSettingsUpdate, AreaNode, AreaInput, ManualActuals, BaselineStatus, InputStatus } from "@/lib/progress-report/api-types";
import type { Solution } from "@/lib/progress-report/input";
import type { RegenerationPreview, RegenerationRequest } from "@/lib/progress-report/api-types";
export type { StageCategory };

/** 프로젝트별 단계 정의 타입 (DB의 StageDef 모델) */
export interface ProgressStageDef {
  id: string;
  projectId: string;
  category: StageCategory;
  name: string;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProgressCategoryPlan {
  id: string;
  projectId: string;
  category: StageCategory;
  openDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ProgressRiskIssueStatus =
  | "OPEN"
  | "IN_PROGRESS"
  | "WAITING_DECISION"
  | "RESOLVED"
  | "CLOSED";

export interface ProgressRiskIssue {
  id: string;
  projectId: string;
  stageCategory: StageCategory;
  majorCategory: string;
  title: string;
  description: string | null;
  isScheduleRisk: boolean;
  targetDate: string | null;
  status: ProgressRiskIssueStatus;
  needsEscalation: boolean;
  assignee: string | null;
  decisionMaker: string | null;
  submittedDate: string;
  resolvedDate: string | null;
  remarks: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProgressTaskStageDetail {
  id: string;
  taskId: string;
  stageId: string;
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED";
  description: string | null;
  issue: string | null;
  assigneeUserId: string | null;
  createdAt: string;
  updatedAt: string;
  stage?: ProgressStageDef;
  assigneeUser?: {
    id: string;
    name: string | null;
    email: string;
    avatar?: string | null;
  } | null;
}

// ============================================
// API 클라이언트
// ============================================

/**
 * 파일을 요청 본문 그대로 올린다 (FormData 아님). 원본 이름은 x-file-name 헤더(encodeURIComponent).
 * 진행률(0~1)을 받으려고 XHR 을 쓴다 (fetch 는 업로드 진행률이 없다). 문서함 파일 · 음성 파이프라인이 같이 쓴다.
 */
export function uploadRawFile<T>(
  method: "PUT" | "POST",
  url: string,
  file: File,
  onProgress?: (ratio: number) => void,
  headers: Record<string, string> = {}
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    xhr.setRequestHeader("x-file-name", encodeURIComponent(file.name));
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(e.loaded / e.total);
    };
    xhr.onload = () => {
      let body: unknown = null;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        /* IIS 등 앞단이 HTML 오류를 돌려준 경우 */
      }
      if (xhr.status >= 200 && xhr.status < 300 && body) return resolve(body as T);
      const message =
        (body as { error?: string } | null)?.error ??
        (xhr.status === 413 || xhr.status === 404 ? "파일이 너무 커서 서버가 받지 않았습니다." : `파일을 올리지 못했습니다. (${xhr.status})`);
      reject(new Error(message));
    };
    xhr.onerror = () => reject(new Error("네트워크 오류로 파일을 올리지 못했습니다."));
    xhr.send(file);
  });
}

export const api = {
  // ============================================
  // 메뉴 관리 API (그룹 · 배치 · 권한 · 즐겨찾기)
  // ============================================
  menu: {
    tree: () => get<MenuTreeCategory[]>("/api/menu/tree"),
    unassigned: () => get<string[]>("/api/menu/unassigned"),
    me: () => get<MyMenuAccess>("/api/menu/me"),
    createCategory: (data: { code: string; label: string; icon?: string | null; isActive?: boolean }) =>
      post<MenuTreeCategory>("/api/menu/categories", data),
    updateCategory: (code: string, data: { label?: string; icon?: string | null; isActive?: boolean }) =>
      patch<MenuTreeCategory>(`/api/menu/categories/${encodeURIComponent(code)}`, data),
    deleteCategory: (code: string) => del<{ success: boolean }>(`/api/menu/categories/${encodeURIComponent(code)}`),
    reorderCategories: (items: Array<{ code: string; sortOrder: number }>) =>
      patch<{ success: boolean }>("/api/menu/categories/reorder", { items }),
    reorderItems: (code: string, items: Array<{ menuCode: string; sortOrder: number }>) =>
      patch<{ success: boolean }>(`/api/menu/categories/${encodeURIComponent(code)}/items`, { items }),
    moveItem: (menuCode: string, toCategoryCode: string | null) =>
      patch<{ success: boolean }>("/api/menu/items/move", { menuCode, toCategoryCode }),
    permissions: (role: string) => get<string[] | null>("/api/menu/permissions", { role }),
    savePermissions: (role: string, menuCodes: string[]) => put<string[]>("/api/menu/permissions", { role, menuCodes }),
    favorites: () => get<string[]>("/api/menu/favorites"),
    saveFavorites: (menuCodes: string[]) => put<string[]>("/api/menu/favorites", { menuCodes }),
    folders: () => get<MenuFavoriteFolders>("/api/menu/favorites/folders"),
    createFolder: (name: string) => post<{ id: string; name: string; sortOrder: number }>("/api/menu/favorites/folders", { name }),
    renameFolder: (id: string, name: string) => patch<{ id: string; name: string }>(`/api/menu/favorites/folders/${id}`, { name }),
    deleteFolder: (id: string) => del<{ success: boolean }>(`/api/menu/favorites/folders/${id}`),
    moveFavorite: (menuCode: string, folderId: string | null) =>
      put<{ success: boolean }>(`/api/menu/favorites/${encodeURIComponent(menuCode)}/folder`, { folderId }),
  },

  /** 프로젝트 API */
  projects: {
    list: (params?: { status?: string; ownerId?: string; accessibleOnly?: boolean }) =>
      get<Project[]>("/api/projects", params ? {
        ...(params.status !== undefined ? { status: params.status } : {}),
        ...(params.ownerId !== undefined ? { ownerId: params.ownerId } : {}),
        ...(params.accessibleOnly !== undefined ? { accessibleOnly: String(params.accessibleOnly) } : {}),
      } : undefined),
    get: (id: string) => get<Project>(`/api/projects/${id}`),
    create: (data: { name: string; description?: string; startDate?: string; endDate?: string }) =>
      post<Project>("/api/projects", data),
    update: (id: string, data: Partial<Project>) =>
      patch<Project>(`/api/projects/${id}`, data),
    delete: (id: string) => del<{ message: string }>(`/api/projects/${id}`),
  },

  /** 태스크 API */
  tasks: {
    list: (params?: { projectId?: string; status?: string; assigneeId?: string }) =>
      get<Task[]>("/api/tasks", params),
    get: (id: string) => get<Task>(`/api/tasks/${id}`),
    /** 태스크 생성 (다중 담당자, 요구사항 연결, WBS 항목 연결, 시작일/마감일 지원) */
    create: (data: { title: string; description?: string; projectId: string; assigneeId?: string; assigneeIds?: string[]; priority?: string; startDate?: string; dueDate?: string; requirementId?: string; wbsItemId?: string }) =>
      post<Task>("/api/tasks", data),
    /** 태스크 수정 (담당자, 요구사항, WBS 항목, 시작일/마감일 변경 지원) */
    update: (id: string, data: Partial<Task> & { assigneeIds?: string[]; requirementId?: string | null; wbsItemId?: string | null }) =>
      patch<Task>(`/api/tasks/${id}`, data),
    delete: (id: string) => del<{ message: string }>(`/api/tasks/${id}`),
  },

  /** 태스크 연결 API (플로우 차트용) */
  taskConnections: {
    list: (params?: { projectId?: string }) =>
      get<TaskConnection[]>("/api/task-connections", params),
    create: (data: {
      fromTaskId: string;
      toTaskId: string;
      projectId: string;
      type?: string;
      label?: string;
      color?: string;
      animated?: boolean;
      sourceHandle?: string;
      targetHandle?: string;
    }) => post<TaskConnection>("/api/task-connections", data),
    delete: (id: string) => del<{ message: string }>(`/api/task-connections/${id}`),
  },

  /** TO-BE 설계 API */
  toBe: {
    get: (projectId: string) => get<ToBeData>("/api/to-be", { projectId }),
    create: (projectId: string, data: ToBeItemInput) => post<ToBeItem>("/api/to-be/items", { projectId, ...data }),
    update: (id: string, data: ToBeItemInput) => patch<ToBeItem>(`/api/to-be/items/${id}`, data),
    delete: (id: string) => del<{ success: boolean }>(`/api/to-be/items/${id}`),
    draftFromAsIs: (projectId: string) => post<{ created: number; skipped: number }>("/api/to-be/draft", { projectId }),
    design: (id: string) => get<ToBeDesign>(`/api/to-be/items/${id}`),
    analysis: (projectId: string) => get<ToBeAnalysis>("/api/to-be/analysis", { projectId }),
    suggest: (id: string) => post<{ suggestion: ToBeSuggestion }>(`/api/to-be/items/${id}/suggest`, {}),
    saveDesign: (id: string, data: ToBeDesignInput) => put<ToBeDesign>(`/api/to-be/items/${id}/design`, data),
  },

  /** 대시보드 상단 "프로젝트 한눈에" 집계 (오늘 · 누적 · 미결 · 긴급 · 14일 추이) */
  projectPulse: (projectId: string) => get<ProjectPulse>("/api/dashboard/project-pulse", { projectId }),

  /** 오늘 통계 API (헤더 스크롤러용) */
  todayStats: {
    list: (params?: { projectId?: string }) =>
      get<{ tasks: number; completedTasks: number; discussionItems: number; customerRequirements: number; fieldIssues: number }>("/api/dashboard/today-stats", params),
  },

  /** 요구사항 API */
  requirements: {
    list: (params?: { projectId?: string; status?: string; priority?: string }) =>
      get<Requirement[]>("/api/requirements", params),
    get: (id: string) => get<Requirement>(`/api/requirements/${id}`),
    create: (data: {
      title: string;
      description?: string;
      projectId: string;
      priority?: string;
      category?: string;
      oneDriveLink?: string;
      dueDate?: string;
      requesterId?: string;
      assigneeId?: string;
    }) => post<Requirement>("/api/requirements", data),
    update: (id: string, data: Partial<Requirement>) =>
      patch<Requirement>(`/api/requirements/${id}`, data),
    delete: (id: string) => del<{ message: string }>(`/api/requirements/${id}`),
    /** 요구사항 통계 조회 (담당자별 처리 현황) */
    stats: (params?: { projectId?: string }) =>
      get<RequirementStats>("/api/requirements/stats", params as Record<string, string | undefined>),
  },

  /** 휴무/일정 API */
  holidays: {
    list: (params?: { type?: string; year?: string; month?: string; projectId?: string }) =>
      get<Holiday[]>("/api/holidays", params),
    get: (id: string) => get<Holiday>(`/api/holidays/${id}`),
    create: (data: {
      title: string;
      description?: string;
      date: string;
      endDate?: string;
      type: string;
      isAllDay?: boolean;
      startTime?: string;
      endTime?: string;
      projectId: string;
      userId?: string;
    }) => post<Holiday>("/api/holidays", data),
    update: (id: string, data: Partial<Holiday>) =>
      patch<Holiday>(`/api/holidays/${id}`, data),
    delete: (id: string) => del<{ message: string }>(`/api/holidays/${id}`),
    /** 오늘의 일정 조회 */
    today: (params?: { projectId?: string; userId?: string }) =>
      get<Holiday[]>("/api/holidays/today", params),
  },

  /** 타임라인 행 API */
  timelineRows: {
    list: (params: { projectId: string }) =>
      get<TimelineRow[]>("/api/timeline-rows", params as Record<string, string | undefined>),
    get: (id: string) => get<TimelineRow>(`/api/timeline-rows/${id}`),
    create: (data: {
      name: string;
      projectId: string;
      color?: string;
      isDefault?: boolean;
      /** 부모 행 ID (자식 행 생성 시 지정) */
      parentId?: string;
    }) => post<TimelineRow>("/api/timeline-rows", data),
    update: (id: string, data: Partial<TimelineRow>) =>
      patch<TimelineRow>(`/api/timeline-rows/${id}`, data),
    delete: (id: string) => del<{ message: string }>(`/api/timeline-rows/${id}`),
  },

  /** 마일스톤 API (기간 막대 형태) */
  milestones: {
    list: (params: { projectId: string; rowId?: string; status?: MilestoneStatus }) =>
      get<Milestone[]>("/api/milestones", params as Record<string, string | undefined>),
    get: (id: string) => get<Milestone>(`/api/milestones/${id}`),
    create: (data: {
      name: string;
      startDate: string;
      endDate: string;
      projectId: string;
      rowId?: string;
      description?: string;
      status?: MilestoneStatus;
      color?: string;
      order?: number;
    }) => post<Milestone>("/api/milestones", data),
    update: (id: string, data: Partial<Milestone>) =>
      patch<Milestone>(`/api/milestones/${id}`, data),
    delete: (id: string) => del<{ message: string }>(`/api/milestones/${id}`),
  },

  /** 핀포인트 API (삼각형 마커) */
  pinpoints: {
    list: (params: { projectId: string; rowId?: string }) =>
      get<Pinpoint[]>("/api/pinpoints", params as Record<string, string | undefined>),
    get: (id: string) => get<Pinpoint>(`/api/pinpoints/${id}`),
    create: (data: {
      name: string;
      date: string;
      projectId: string;
      rowId: string;
      description?: string;
      color?: string;
    }) => post<Pinpoint>("/api/pinpoints", data),
    update: (id: string, data: Partial<Pinpoint>) =>
      patch<Pinpoint>(`/api/pinpoints/${id}`, data),
    delete: (id: string) => del<{ message: string }>(`/api/pinpoints/${id}`),
  },

  /** 팀 멤버 API */
  members: {
    list: (params?: { projectId?: string }) =>
      get<TeamMember[]>("/api/members", params),
    get: (id: string) => get<TeamMember>(`/api/members/${id}`),
    create: (data: { projectId: string; userId: string; role?: string; customRole?: string }) =>
      post<TeamMember>("/api/members", data),
    update: (id: string, data: { role?: string; customRole?: string }) =>
      patch<TeamMember>(`/api/members/${id}`, data),
    delete: (id: string) => del<{ message: string }>(`/api/members/${id}`),
  },

  /** 사용자 API */
  users: {
    list: (params?: { search?: string; email?: string; name?: string }) =>
      get<User[]>("/api/users", params),
    get: (id: string) => get<User>(`/api/users/${id}`),
    create: (data: { id?: string; email: string; name?: string; avatar?: string; affiliation?: Affiliation }) =>
      post<User>("/api/users", data),
    update: (id: string, data: { name?: string; role?: string; avatar?: string; affiliation?: Affiliation; password?: string }) =>
      patch<User>(`/api/users/${id}`, data),
    delete: (id: string) => del<{ message: string }>(`/api/users/${id}`),
  },

  /** 이슈 API */
  issues: {
    list: (params?: { projectId?: string; status?: string; priority?: string; category?: string; type?: string }) =>
      get<Issue[]>("/api/issues", params),
    get: (id: string) => get<Issue>(`/api/issues/${id}`),
    create: (data: {
      title: string;
      description?: string;
      projectId: string;
      priority?: string;
      category?: string;
      type?: string;  // 유형 (기능/비기능)
      resolution?: string;  // 처리내용
      dueDate?: string;
      reporterId?: string;
      assigneeId?: string;
      areaId?: string | null;
      impact?: string | null;
      blockedWbsIds?: string[];
      solutions?: Solution[];
      recommendedKey?: string | null;
      needsCustomerDecision?: boolean;
      decisionDueDate?: string | null;
    }) => post<Issue>("/api/issues", data),
    update: (id: string, data: Partial<Issue>) =>
      patch<Issue>(`/api/issues/${id}`, data),
    delete: (id: string) => del<{ message: string }>(`/api/issues/${id}`),
    /** 이슈 통계 조회 (카테고리별, 해결/미해결) */
    stats: (params?: { projectId?: string }) =>
      get<IssueStats>("/api/issues/stats", params as Record<string, string | undefined>),
  },

  /** WBS API (계층형 구조) */
  wbs: {
    /** WBS 목록 조회 (기본: 트리 구조, flat=true: 평탄화) */
    list: (params: { projectId: string; flat?: string; parentId?: string }) =>
      get<WbsItem[]>("/api/wbs", params),
    /** WBS 항목 상세 조회 */
    get: (id: string) => get<WbsItem>(`/api/wbs/${id}`),
    /** WBS 항목 생성 */
    create: (data: {
      name: string;
      description?: string;
      projectId: string;
      parentId?: string;
      level: WbsLevel;
      assigneeIds?: string[];
      startDate?: string;
      endDate?: string;
      weight?: number;
      deliverableName?: string;
      deliverableLink?: string;
    }) => post<WbsItem>("/api/wbs", data),
    /** WBS 항목 수정 */
    update: (id: string, data: {
      name?: string;
      description?: string;
      status?: string;
      progress?: number;
      startDate?: string;
      endDate?: string;
      weight?: number;
      assigneeIds?: string[];
      order?: number;
      deliverableName?: string;
      deliverableLink?: string;
    }) => patch<WbsItem>(`/api/wbs/${id}`, data),
    /** WBS 항목 삭제 (자식도 함께 삭제됨) */
    delete: (id: string) => del<{ message: string; deletedId: string; childrenDeleted: number }>(`/api/wbs/${id}`),
    /** WBS 항목 이동 (parentId null = 최상위, afterId 없음 = 맨 뒤 · null = 맨 앞) */
    move: (id: string, target: MoveTarget) =>
      patch<{ item: MoveChange; descendantCount: number; renumbered: Array<{ id: string; from: string; to: string }> }>(`/api/wbs/${id}/move`, target),
    /** WBS 단위업무 기반 담당자별 통계 조회 */
    stats: (params?: { projectId?: string }) =>
      get<WbsStats>("/api/wbs/stats", params as Record<string, string | undefined>),
    /** WBS 프로젝트 일정 통계 조회 (총일수, 휴무, 작업일, 진행률 등) */
    scheduleStats: (params: { projectId: string }) =>
      get<WbsScheduleStats>("/api/wbs/schedule-stats", params),
  },

  /** AI 페르소나 API */
  personas: {
    list: () => get<AiPersona[]>("/api/ai-personas"),
    get: (id: string) => get<AiPersona>(`/api/ai-personas/${id}`),
    create: (data: { name: string; description?: string; icon?: string; systemPrompt: string }) =>
      post<AiPersona>("/api/ai-personas", data),
    update: (id: string, data: { name?: string; description?: string; icon?: string; systemPrompt?: string; isActive?: boolean }) =>
      patch<AiPersona>(`/api/ai-personas/${id}`, data),
    delete: (id: string) => del<{ message: string }>(`/api/ai-personas/${id}`),
  },

  /** 주간보고 API */
  /** 고객 진행보고 (주간 업무보고 > 고객 진행보고 · 진행보고 설정) */
  progressReport: {
    regenerate: (projectId: string, data: RegenerationRequest) => post<RegenerationPreview>(`/api/progress-report/report/regenerate?projectId=${encodeURIComponent(projectId)}`, data),
    report: (projectId: string, week?: number) => get<ReportResponse>("/api/progress-report/report", { projectId, week: week ? String(week) : undefined }),
    confirm: (projectId: string, week: number) => post<{ ok: true; week: number }>(`/api/progress-report/report/confirm?projectId=${projectId}`, { week }),
    unconfirm: (projectId: string, week: number) => del<{ ok: true }>(`/api/progress-report/report/confirm?projectId=${projectId}&week=${week}`),
    settings: (projectId: string) => get<ProgressSettings>("/api/progress-report/settings", { projectId }),
    saveSettings: (projectId: string, data: ProgressSettingsUpdate) => put<{ ok: true }>(`/api/progress-report/settings?projectId=${projectId}`, data),
    areas: (projectId: string) => get<AreaNode[]>("/api/progress-report/areas", { projectId }),
    seedAreas: (projectId: string) => post<AreaNode[]>(`/api/progress-report/areas?projectId=${projectId}`, { seed: true }),
    saveAreas: (projectId: string, areas: AreaInput[]) => put<AreaNode[]>(`/api/progress-report/areas?projectId=${projectId}`, { areas }),
    manualActuals: (projectId: string) => get<ManualActuals>("/api/progress-report/manual-actuals", { projectId }),
    saveManualActuals: (projectId: string, items: { weekNumber: number; cumulativeActual: number | null }[]) => put<{ ok: true }>(`/api/progress-report/manual-actuals?projectId=${projectId}`, { items }),
    baseline: (projectId: string) => get<BaselineStatus>("/api/progress-report/baseline", { projectId }),
    saveBaseline: (projectId: string, data: { reason?: string; decidedAt?: string; meetingMinuteId?: string }) => post<{ version: number }>(`/api/progress-report/baseline?projectId=${projectId}`, data),
    role: (projectId: string) => get<{ role: ProgressRole }>("/api/progress-report/role", { projectId }),
    inputStatus: (projectId: string, week?: number) => get<InputStatus>("/api/progress-report/input-status", { projectId, week: week ? String(week) : undefined }),
  },
  weeklyReports: {
    /** 주간보고 목록 조회 */
    list: (params?: { projectId?: string; userId?: string; year?: string; weekNumber?: string }) =>
      get<WeeklyReport[]>("/api/weekly-reports", params),
    /** 주간보고 상세 조회 */
    get: (id: string) => get<WeeklyReport>(`/api/weekly-reports/${id}`),
    /** 주간보고 생성 */
    create: (data: {
      projectId: string;
      year: number;
      weekNumber: number;
      weekStart: string;
      weekEnd: string;
      issueContent?: string;
    }) => post<WeeklyReport>("/api/weekly-reports", data),
    /** 주간보고 수정 */
    update: (id: string, data: {
      issueContent?: string;
      status?: ReportStatus;
    }) => patch<WeeklyReport>(`/api/weekly-reports/${id}`, data),
    /** 주간보고 삭제 */
    delete: (id: string) => del<{ message: string }>(`/api/weekly-reports/${id}`),
    /** 자동 데이터 로드 (전주계획 + 완료된 Task) */
    autoLoad: (params: { projectId: string; year: string; weekNumber: string }) =>
      get<AutoLoadData>("/api/weekly-reports/auto-load", params),
  },

  /** 주간보고 항목 API */
  weeklyReportItems: {
    /** 항목 목록 조회 */
    list: (reportId: string) =>
      get<WeeklyReportItem[]>(`/api/weekly-reports/${reportId}/items`),
    /** 항목 추가 */
    create: (reportId: string, data: {
      type: ReportItemType;
      category: WorkCategory;
      title: string;
      description?: string;
      targetDate?: string;
      remarks?: string;
      isAdditional?: boolean;
      sourcePlanId?: string;
      resultState?: string | null;
      isCompleted?: boolean;
      progress?: number;
      linkedTaskId?: string;
      linkedWbsId?: string;
      effortDays?: number | null;
      order?: number;
    }) => post<WeeklyReportItem>(`/api/weekly-reports/${reportId}/items`, data),
    /** 항목 수정 */
    update: (reportId: string, itemId: string, data: Partial<Omit<WeeklyReportItem, "id" | "reportId" | "createdAt" | "updatedAt">>) =>
      patch<WeeklyReportItem>(`/api/weekly-reports/${reportId}/items/${itemId}`, data),
    /** 항목 삭제 */
    delete: (reportId: string, itemId: string) =>
      del<{ message: string }>(`/api/weekly-reports/${reportId}/items/${itemId}`),
  },

  /** 고객요구사항 API */
  customerRequirements: {
    /** 목록 조회 (필터링 지원) */
    list: (params?: { projectId?: string; applyStatus?: string; search?: string }) =>
      get<CustomerRequirement[]>("/api/customer-requirements", params),
    /** 단건 조회 */
    get: (id: string) => get<CustomerRequirement>(`/api/customer-requirements/${id}`),
    /** 생성 (관리번호 자동 부여) */
    create: (data: {
      projectId: string;
      category?: string;
      functionName: string;
      content: string;
      requestDate?: string;
      requester?: string;
      solution?: string;
      applyStatus?: ApplyStatus;
      remarks?: string;
      toBeCode?: string;
      completeDate?: string;
    }) => post<CustomerRequirement>("/api/customer-requirements", data),
    /** 수정 */
    update: (id: string, data: Partial<CustomerRequirement>) =>
      patch<CustomerRequirement>(`/api/customer-requirements/${id}`, data),
    /** 삭제 */
    delete: (id: string) => del<{ message: string }>(`/api/customer-requirements/${id}`),
    /** 엑셀 임포트 (FormData 전송) */
    import: async (formData: FormData): Promise<CustomerRequirementImportResult> => {
      const response = await fetch("/api/customer-requirements/import", {
        method: "POST",
        body: formData,
      });
      return handleResponse<CustomerRequirementImportResult>(response);
    },
  },

  /** 주간보고 취합 API */
  weeklySummaries: {
    /** 취합 보고서 목록 조회 */
    list: (params?: { projectId?: string; year?: string; weekNumber?: string }) =>
      get<WeeklySummary[]>("/api/weekly-summaries", params),
    /** 취합 보고서 상세 조회 */
    get: (id: string) => get<WeeklySummary>(`/api/weekly-summaries/${id}`),
    /** 취합 보고서 생성 */
    create: (data: {
      projectId: string;
      year: number;
      weekNumber: number;
      weekStart: string;
      weekEnd: string;
      title: string;
      reportIds: string[];
      createdById: string;
    }) => post<WeeklySummary>("/api/weekly-summaries", data),
    /** 취합 보고서 수정 (reportIds 전달 시 재취합) */
    update: (id: string, data: {
      title?: string;
      llmSummary?: string;
      llmInsights?: string;
      reportIds?: string[];
    }) => patch<WeeklySummary>(`/api/weekly-summaries/${id}`, data),
    /** 취합 보고서 삭제 */
    delete: (id: string) => del<{ message: string }>(`/api/weekly-summaries/${id}`),
    /** LLM 분석 실행 */
    analyze: (id: string) => post<WeeklySummary>(`/api/weekly-summaries/${id}/analyze`),
  },

  /** 문서함 API */
  documents: {
    /** 목록 조회 (필터링 지원) */
    list: (params?: {
      projectId?: string;
      category?: string;
      sourceType?: string;
      search?: string;
      favoriteOnly?: string;
      isPersonal?: string;
    }) => get<Document[]>("/api/documents", params),
    /** 단건 조회 */
    get: (id: string) => get<Document>(`/api/documents/${id}`),
    /** 생성 */
    create: (data: {
      projectId: string;
      name: string;
      description?: string;
      category: DocumentCategory;
      version?: string;
      sourceType: DocumentSourceType;
      url?: string;
      tags?: string[];
      isPersonal?: boolean;
    }) => post<Document>("/api/documents", data),
    /** 수정 */
    update: (id: string, data: Partial<Document>) =>
      patch<Document>(`/api/documents/${id}`, data),
    /** 삭제 */
    delete: (id: string) => del<{ success: boolean }>(`/api/documents/${id}`),
    /** 서버 업로드 파일 주소 (download=true 면 항상 내려받기) */
    fileUrl: (id: string, download = false) => `/api/documents/${id}/file${download ? "?download=1" : ""}`,
    /**
     * 파일 올리기 (있으면 바꾸기). 본문이 파일 자체이며 진행률을 받으려고 XHR 을 쓴다 (fetch 는 업로드 진행률이 없다)
     */
    uploadFile: (id: string, file: File, onProgress?: (ratio: number) => void) =>
      uploadRawFile<Document>("PUT", `/api/documents/${id}/file`, file, onProgress),
  },

  /** 음성 공통 파이프라인 (녹음 → 전사 → 종류별 정리) */
  voiceIntake: {
    /** 작업 시작: 본문이 녹음 파일, 진행률은 업로드 비율 → jobId. hint 는 용어 힌트(빈 문자열이면 힌트 없음) */
    start: (
      params: { projectId: string; kind: VoiceKind; date: string; mode: "quality" | "diarize"; hint: string },
      file: File,
      onProgress?: (ratio: number) => void
    ) => {
      const q = new URLSearchParams({ projectId: params.projectId, kind: params.kind, date: params.date, mode: params.mode });
      return uploadRawFile<{ jobId: string }>("POST", `/api/voice-intake?${q}`, file, onProgress, {
        "x-voice-hint": encodeURIComponent(params.mode === "diarize" ? "" : params.hint),
      });
    },
    /** 작업 상태 */
    status: (jobId: string) => get<VoiceIntakeStatus>(`/api/voice-intake/${jobId}`),
    /** 참고자료를 문서함에 등록 (서버에 있는 원본 녹음을 문서 파일로) */
    registerDocument: (jobId: string, data: { name: string; description: string; isPersonal: boolean }) =>
      post<Document>(`/api/voice-intake/${jobId}/document`, data),
  },

  /** 설비 관리 API */
  equipment: {
    /** 설비 목록 조회 (사업부/라인 필터 지원) */
    list: (params?: { projectId?: string; lineCode?: string }) =>
      get<Equipment[]>("/api/equipment", params),
    /** 설비 상세 조회 */
    get: (id: string) => get<Equipment>(`/api/equipment/${id}`),
    /** 설비 생성 (코드 자동 생성) */
    create: (data: {
      projectId: string;
      name: string;
      type: EquipmentType;
      status?: EquipmentStatus;
      positionX?: number;
      positionY?: number;
      description?: string;
      location?: string;
      lineCode?: string;         // 라인코드 (예: L1, L2, LINE-A)
      imageUrl?: string;         // 설비 이미지 URL
      manufacturer?: string;
      modelNumber?: string;
      serialNumber?: string;
      purchaseDate?: string;
      warrantyEndDate?: string;
      ipAddress?: string;        // IP 주소 (예: 192.168.1.100)
      portNumber?: number;       // PORT 번호 (예: 8080)
      isLogTarget?: boolean;     // 로그수집대상 여부
      isInterlockTarget?: boolean; // 인터락대상 여부
      isBarcodeEnabled?: boolean;  // 바코드 식별가능 여부
      logCollectionPath?: string;  // 로그수집위치 (예: C:\Logs, /var/log)
      systemType?: SystemType;     // 시스템 종류 (Windows XP, 10, 11, Linux, 기타)
    }) => post<Equipment>("/api/equipment", data),
    /** 설비 수정 */
    update: (id: string, data: Partial<Equipment>) =>
      patch<Equipment>(`/api/equipment/${id}`, data),
    /** 설비 삭제 */
    delete: (id: string) => del<{ message: string }>(`/api/equipment/${id}`),
    /** 설비 위치 일괄 업데이트 (캔버스 저장용) */
    bulkUpdate: (updates: { id: string; positionX: number; positionY: number }[]) =>
      post<{ success: boolean; updatedCount: number; message: string }>(
        "/api/equipment/bulk-update",
        { updates }
      ),
    /** 필터 목록 조회 (사업부/라인 코드) */
    getFilters: (projectId: string) =>
      get<{ lines: string[] }>("/api/equipment/filters", { projectId }),
  },

  /** 설비 속성 API */
  equipmentProperties: {
    /** 속성 목록 조회 */
    list: (equipmentId: string) =>
      get<EquipmentProperty[]>(`/api/equipment/${equipmentId}/properties`),
    /** 속성 추가 */
    create: (equipmentId: string, data: {
      key: string;
      value: string;
      valueType?: PropertyValueType;
      unit?: string;
      order?: number;
    }) => post<EquipmentProperty>(`/api/equipment/${equipmentId}/properties`, data),
    /** 속성 수정 */
    update: (equipmentId: string, propertyId: string, data: Partial<EquipmentProperty>) =>
      patch<EquipmentProperty>(`/api/equipment/${equipmentId}/properties/${propertyId}`, data),
    /** 속성 삭제 */
    delete: (equipmentId: string, propertyId: string) =>
      del<{ message: string }>(`/api/equipment/${equipmentId}/properties/${propertyId}`),
  },

  /** 설비 연결 API */
  equipmentConnections: {
    /** 연결 목록 조회 */
    list: (params?: { projectId?: string }) =>
      get<EquipmentConnection[]>("/api/equipment/connections", params),
    /** 연결 생성 */
    create: (data: {
      fromEquipmentId: string;
      toEquipmentId: string;
      label?: string;
      type?: ConnectionType;
      color?: string;
      animated?: boolean;
      order?: number;
      sourceHandle?: string;  // 출발 핸들 (top, right, bottom, left)
      targetHandle?: string;  // 도착 핸들 (top, right, bottom, left)
    }) => post<EquipmentConnection>("/api/equipment/connections", data),
    /** 연결 수정 */
    update: (id: string, data: Partial<EquipmentConnection>) =>
      patch<EquipmentConnection>(`/api/equipment/connections/${id}`, data),
    /** 연결 삭제 */
    delete: (id: string) =>
      del<{ message: string }>(`/api/equipment/connections/${id}`),
  },

  /** 현업이슈 API */
  fieldIssues: {
    /** 목록 조회 (필터링 지원) */
    list: (params?: { projectId?: string; status?: string; search?: string }) =>
      get<FieldIssue[]>("/api/field-issues", params),
    /** 단건 조회 */
    get: (id: string) => get<FieldIssue>(`/api/field-issues/${id}`),
    /** 생성 (이슈번호 자동 부여) */
    create: (data: {
      projectId: string;
      category?: string;
      title: string;
      description?: string;
      registeredDate?: string;
      issuer?: string;
      requirementCode?: string;
      assignee?: string;
      status?: FieldIssueStatus;
      targetDate?: string;
      completedDate?: string;
      proposedSolution?: string;
      finalSolution?: string;
      remarks?: string;
    }) => post<FieldIssue>("/api/field-issues", data),
    /** 수정 */
    update: (id: string, data: Partial<FieldIssue>) =>
      patch<FieldIssue>(`/api/field-issues/${id}`, data),
    /** 삭제 */
    delete: (id: string) => del<{ message: string }>(`/api/field-issues/${id}`),
    /** 엑셀 임포트 (FormData 전송) */
    import: async (formData: FormData): Promise<FieldIssueImportResult> => {
      const response = await fetch("/api/field-issues/import", {
        method: "POST",
        body: formData,
      });
      return handleResponse<FieldIssueImportResult>(response);
    },
  },

  /** 백업 관리 API */
  backups: {
    /** 백업 파일 목록 조회 */
    list: () => get<{ filename: string; size: number; createdAt: string }[]>("/api/backups"),
    /** 새 백업 생성 */
    create: () => post<{ success: boolean; filename: string; size: number; tables: number; totalRows: number; createdAt: string }>("/api/backups"),
    /** 백업 파일 삭제 */
    delete: (filename: string) => del<{ message: string }>(`/api/backups/${encodeURIComponent(filename)}`),
    /** 백업 파일 다운로드 URL */
    downloadUrl: (filename: string) => `/api/backups/${encodeURIComponent(filename)}`,
  },

  // ============================================
  // 인터뷰 관리 API
  // ============================================
  interviews: {
    /** 목록 조회 (필터링 지원) */
    list: (params?: { projectId?: string; transferStatus?: string; search?: string }) =>
      get<Interview[]>("/api/interviews", params),
    /** 단건 조회 */
    get: (id: string) => get<Interview>(`/api/interviews/${id}`),
    /** 생성 (인터뷰 코드 자동 부여) */
    create: (data: {
      projectId: string;
      title: string;
      interviewDate?: string;
      interviewer?: string;
      interviewee?: string;
      currentProcess?: string;
      painPoints?: string;
      desiredResults?: string;
      technicalConstraints?: string;
      questions?: string;
      remarks?: string;
    }) => post<Interview>("/api/interviews", data),
    /** 수정 */
    update: (id: string, data: Partial<Interview>) =>
      patch<Interview>(`/api/interviews/${id}`, data),
    /** 삭제 */
    delete: (id: string) => del<{ message: string }>(`/api/interviews/${id}`),
  },

  // ============================================
  // 회의록 관리 API
  // ============================================
  meetingMinutes: {
    /** 목록 조회 (projectId 필수) */
    list: (params: { projectId: string; search?: string }) =>
      get<MeetingMinute[]>("/api/meeting-minutes", params),
    /** 단건 조회 */
    get: (id: string) => get<MeetingMinute>(`/api/meeting-minutes/${id}`),
    /** 생성 (문서번호 자동 부여) */
    create: (data: MeetingMinuteInput & { projectId: string; title: string; meetingDate: string }) =>
      post<MeetingMinute>("/api/meeting-minutes", data),
    /** 수정 */
    update: (id: string, data: MeetingMinuteInput) =>
      patch<MeetingMinute>(`/api/meeting-minutes/${id}`, data),
    /** 삭제 */
    delete: (id: string) => del<{ message: string }>(`/api/meeting-minutes/${id}`),
    /** 회의록 양식 엑셀 가져오기 (FormData: projectId, file 여러 개) */
    import: async (formData: FormData): Promise<MeetingMinuteImportResult> => {
      const response = await fetch("/api/meeting-minutes/import", { method: "POST", body: formData });
      return handleResponse<MeetingMinuteImportResult>(response);
    },
    /** AI 분석 조회 (없으면 analysis: null) */
    getAnalysis: (id: string) => get<{ analysis: MeetingMinuteAnalysis | null }>(`/api/meeting-minutes/${id}/analysis`),
    /** AI 분석 시작 (202, 결과는 getAnalysis 로 묻는다) */
    analyze: (id: string) => post<{ analysis: MeetingMinuteAnalysis | null }>(`/api/meeting-minutes/${id}/analysis`, {}),
  },

  // ============================================
  // 단계 정의(StageDef) API
  // ============================================
  /** 프로젝트별 카테고리 단계 정의 API */
  stageDefs: {
    list: (projectId: string, category?: StageCategory) =>
      get<ProgressStageDef[]>(
        `/api/projects/${projectId}/stage-defs`,
        category ? { category } : undefined
      ),
    create: (projectId: string, data: { category: StageCategory; name: string; order?: number }) =>
      post<ProgressStageDef>(`/api/projects/${projectId}/stage-defs`, data),
    update: (id: string, data: { name?: string; order?: number }) =>
      patch<ProgressStageDef>(`/api/stage-defs/${id}`, data),
    delete: (id: string) => del<{ message: string }>(`/api/stage-defs/${id}`),
    mergeInto: (sourceId: string, targetStageId: string) =>
      post<{ movedTaskCount: number }>(`/api/stage-defs/${sourceId}/merge-into`, { targetStageId }),
  },

  /** 프로젝트별 진도 카테고리 오픈 기준일 API */
  categoryPlans: {
    list: (projectId: string) =>
      get<ProgressCategoryPlan[]>(`/api/projects/${projectId}/category-plans`),
    update: (projectId: string, category: StageCategory, data: { openDate: string | null }) =>
      patch<ProgressCategoryPlan>(`/api/projects/${projectId}/category-plans/${category}`, data),
  },

  progressRiskIssues: {
    list: (params: { projectId: string; stageCategory?: StageCategory; majorCategory?: string; status?: string }) =>
      get<ProgressRiskIssue[]>("/api/progress-risk-issues", {
        projectId: params.projectId,
        stageCategory: params.stageCategory,
        majorCategory: params.majorCategory,
        status: params.status,
      }),
    create: (data: {
      projectId: string;
      stageCategory: StageCategory;
      majorCategory: string;
      title: string;
      description?: string;
      isScheduleRisk?: boolean;
      targetDate?: string;
      status?: ProgressRiskIssueStatus;
      needsEscalation?: boolean;
      assignee?: string;
      decisionMaker?: string;
      submittedDate?: string;
      resolvedDate?: string;
      remarks?: string;
    }) => post<ProgressRiskIssue>("/api/progress-risk-issues", data),
    update: (id: string, data: Partial<ProgressRiskIssue>) =>
      patch<ProgressRiskIssue>(`/api/progress-risk-issues/${id}`, data),
    delete: (id: string) => del<{ message: string }>(`/api/progress-risk-issues/${id}`),
  },

  // ============================================
  // 진도 리스크 Task API
  // ============================================
  /** 진도 리스크 task API */
  progressTasks: {
    list: (params: { projectId: string }) =>
      get<ProgressTask[]>("/api/progress-tasks", params),
    get: (id: string) => get<ProgressTask>(`/api/progress-tasks/${id}`),
    create: (data: {
      projectId: string;
      name: string;
      startDate: string;
      endDate: string;
      category?: string;
      description?: string;
      predecessorId?: string;
      isParallel?: boolean;
      stageCategory?: StageCategory;
      currentStageId?: string | null;
    }) => post<ProgressTask>("/api/progress-tasks", data),
    update: (id: string, data: Partial<ProgressTask>) =>
      patch<ProgressTask>(`/api/progress-tasks/${id}`, data),
    delete: (id: string) => del<{ message: string }>(`/api/progress-tasks/${id}`),

    addAssignee: (taskId: string, data: { userId: string; role?: string; allocationPct?: number }) =>
      post<ProgressTaskAssignee>(`/api/progress-tasks/${taskId}/assignees`, data),
    updateAssignee: (taskId: string, userId: string, data: { role?: string; allocationPct?: number }) =>
      patch<ProgressTaskAssignee>(`/api/progress-tasks/${taskId}/assignees/${userId}`, data),
    removeAssignee: (taskId: string, userId: string) =>
      del<{ message: string }>(`/api/progress-tasks/${taskId}/assignees/${userId}`),
    stageDetails: {
      list: (taskId: string) =>
        get<ProgressTaskStageDetail[]>(`/api/progress-tasks/${taskId}/stage-details`),
      update: (taskId: string, stageId: string, data: {
        description?: string | null;
        issue?: string | null;
        assigneeUserId?: string | null;
        status?: ProgressTaskStageDetail["status"];
      }) => patch<ProgressTaskStageDetail>(`/api/progress-tasks/${taskId}/stage-details/${stageId}`, data),
    },
    /** 엑셀 다운로드 URL 생성 (window.location.href에 할당) */
    exportUrl: (projectId: string) =>
      `/api/progress-tasks/export?projectId=${encodeURIComponent(projectId)}`,
  },
};

# 고객 진행보고 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development (read and follow C:/Users/hsyou/.agents/skills/subagent-driven-development/SKILL.md) (recommended) or executing-plans (read and follow C:/Users/hsyou/.agents/skills/executing-plans/SKILL.md) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 주간 업무보고 메뉴 안에서 주차를 고르면 WBS · 주간 업무보고 · 이슈 · 협의 · 설정을 자동으로 모아 5장 고객 진행보고를 미리보기 · 확정 · PPTX 로 내고, 출처가 빈 칸은 "채울 것" 목록으로 넣는 곳까지 안내한다.

**Architecture:** 서버의 `collect`(DB 읽기)가 `ReportInput` 을 만들고, 순수 함수 `buildReport` 가 칸마다 출처 키(`field`)가 붙은 `ReportModel` 을, `runChecks` 가 "채울 것" 목록을 만든다. 미리보기(HTML)와 PPTX 는 같은 `ReportModel` 을 그린다. 확정은 `ReportModel` 을 JSON 으로 저장한다.

**Tech Stack:** Next.js 16 App Router, Prisma 7 + PostgreSQL, React Query, Vitest(jsdom), 새 의존성 `pptxgenjs`(PowerPoint 기본 표 · 콤보 차트).

**Spec:** `docs/specs/2026-12-09-progress-status-design.md` (승인 2026-12-09). 시안: `output/progress-status-report-mockup-v8.html`(git 제외).

## Global Constraints

- 새 메뉴 없음. `/dashboard/weekly-report` 안 탭 3개: `주간 업무보고`(기존) · `고객 진행보고` · `진행보고 설정`. `MENU_REGISTRY` 변경 없음.
- 모든 API: `requireAuth()` → `assertProjectAccess(projectId, user)`. 설정 · 기준 · 확정 · 수기 실적은 PM 만. PM = `user.role === "ADMIN"` 또는 `TeamMember.role` ∈ {OWNER, MANAGER}.
- 고객사 소속 = `User.affiliation` ∈ {CLIENT, HAENGSUNG}. 확정 보고서 조회만, 설정 탭 · 채울 것 · 초안은 API 에서 막는다.
- 판정: 종료일 지남 & 실적 < 100 또는 차이 < −15 → `LATE`(지연), −15 ≤ 차이 < −5 → `RISK`(지연 위험), 그 밖 `OK`(정상). 계획 % = 달력 일수 비례(시작 전 0, 종료 다음 날 100).
- 영역 초기값: 설비 / 인프라(네트워크 · 프린터 · 스캐너 · 서버 · DB) / OPCUA / 비즈니스프로세스 / 기능구현.
- 단계 초기 배치: WBS 1 → 분석·설계, 4 → 개발, 5.1~5.3 → 테스트, 5.4 → 오픈. 단기 프로젝트 초기값: WBS 3.
- 마일스톤 = 단계와 무관하게 WBS 말단 중 시작일 = 종료일 + 단기 프로젝트 마감, 설정의 include/exclude 반영.
- PPTX 파일명 `행성오창_MES_고도화_진행보고_{프로젝트주차}주차.pptx`. 글꼴 Pretendard. 표 헤더 #000/흰 글씨, 보고 주차 열 #E4ECFF 굵게, 계획 #0070C0 · 실적 #FF0000 · 달성률 #55B669.
- 보고서 색은 미리보기 · PPTX 에만. 앱 화면은 `StatStrip`/`StatTile`, 파스텔(`bg-*-50/100/200`) 금지.
- 파일 300줄 이하, 한국어 JSDoc 머리말(`@file` · `@description` · `초보자 가이드:`). 300줄 넘는 기존 파일(`ReportDetailView.tsx` 765, `issues/page.tsx` 846)에는 새 컴포넌트를 만들어 끼우고 본문을 늘리지 않는다.
- 스키마 변경: `schema.prisma` → `npx prisma generate` → `src/lib/api.ts` → `src/hooks/use*.ts` 3곳 동기화. 마이그레이션 SQL 은 `prisma/migrations/<시각>_progress_report/`, 배포 전 운영 DB 에 먼저 적용.
- 테스트 · 실험은 `npm run dev:local`(로컬 DB). `npm run dev` 는 운영 DB 다.
- 날짜는 모두 Asia/Seoul 달력 날짜(`YYYY-MM-DD`)로 계산한다.

## Review Focus

1. **시간대**: DB 의 `2026-12-24T00:00:00Z` 와 KST 자정이 하루 어긋나면 계획 % · D-day · 마일스톤이 틀린다 → Task 2 `toDay()` 테스트로 고정.
2. **비어 있는 WBS**: 시작/종료일 없는 대분류, 가중치 합 0, 자식 없는 대분류에서 NaN · 0 나누기 없이 "-" 로 내고 채울 것(BLOCK)에 뜬다 → Task 2 · 3 테스트.
3. **고객사 계정이 API 를 직접 부름**: 초안 주차 `GET /report`, 설정 `PUT` 이 403 → Task 9 테스트.
4. **프로젝트 밖 주차**: 1주차 이전 · 종료 이후 주차, 주간 업무보고 0건인 주 → 빈 표 + 경고, 예외 없음 → Task 3 테스트.
5. **같은 WBS 를 두 사람이 다른 진척으로 제출**: 마지막 제출 값 + 로그 2건 → Task 6 테스트.

---

## 파일 구조

```
prisma/schema.prisma                                  (모델 추가 · Issue/DiscussionItem/WeeklyReportItem 칼럼)
prisma/migrations/20261209120000_progress_report/migration.sql
src/lib/progress-report/
  types.ts          ReportInput · ReportModel · Cell · Check 타입
  dates.ts          KST 날짜 도우미
  calc.ts           계획 % · 가중 진도 · 판정 · 주차 계획 · 영역 요약
  fields.ts         출처 표(REPORT_FIELDS) — 칸 키 · 이름 · 출처 · 넣는 곳 href
  build.ts          buildReport(input) → ReportModel (순수)
  checks.ts         runChecks(input) → Check[] (순수)
  baseline.ts       diffBaseline(snapshot, wbs) → PlanDiff[] (순수)
  access.ts         isCustomer · isPm · assertPm (서버)
  collect.ts        collectReportInput(projectId, week) (서버, prisma)
  apply-weekly.ts   applyWeeklyReportToWbs(reportId, userId) (서버)
  defaults.ts       초기 영역 · 단계 배치 · 단기 프로젝트 씨앗
  pptx/render.ts · pptx/slides-1-2.ts · pptx/slides-3-5.ts
src/app/api/progress-report/
  settings/route.ts  areas/route.ts  sprints/route.ts  wbs-areas/route.ts
  manual-actuals/route.ts  baseline/route.ts  report/route.ts
  report/confirm/route.ts  report/pptx/route.ts  logo/route.ts  input-status/route.ts
src/hooks/useProgressReport.ts
src/app/dashboard/weekly-report/progress/
  components/ (index.ts, ProgressReportTab, ReportPreview, slides/Slide1~5, CheckList,
               settings/SettingsTab, BaselinePanel, PhaseSprintPanel, AreaPanel, ManualActualPanel, LogoPanel, InputStatusPanel)
  types.ts
src/app/dashboard/weekly-report/components/WeeklyReportTabs.tsx, WbsQuickPick.tsx
src/app/dashboard/issues/components/IssueProgressFields.tsx
src/app/dashboard/discussion-items/components/DiscussionProgressFields.tsx
```

---

### Task 1: 스키마 · 마이그레이션 · 씨앗

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/20261209120000_progress_report/migration.sql`, `src/lib/progress-report/defaults.ts`, `src/lib/progress-report/defaults.test.ts`

**Interfaces:**
- Produces (Prisma 모델 · 칼럼):
  - `ProgressReportSetting { id, projectId @unique, title String?, logoPath String?, phaseMap Json? /* [{phase:"분석·설계"|"개발"|"테스트"|"오픈", wbsIds:string[]}] */, milestoneInclude String[], milestoneExclude String[], updatedAt }` → `progress_report_settings`
  - `ProgressSprint { id, projectId, wbsId, deadline DateTime, stages Json /* [{name,start,end}] */, order Int }` → `progress_sprints`
  - `ProgressArea { id, projectId, name, parentId String?, order Int }` (자기 참조 2단계) → `progress_areas`
  - `ProgressWbsArea { id, projectId, wbsId @unique, areaId }` → `progress_wbs_areas`
  - `ProgressBaseline { id, projectId, version Int, items Json /* BaselineItem[] */, diff Json?, reason String?, decidedAt DateTime?, meetingMinuteId String?, createdById, createdAt }`, `@@unique([projectId, version])` → `progress_baselines` (version 1 = 처음 기준, 최대 version = 현재 기준)
  - `ProgressReportSnapshot { id, projectId, weekNumber Int, model Json, baselineVersion Int?, confirmedAt, confirmedById }`, `@@unique([projectId, weekNumber])` → `progress_report_snapshots`
  - `ProgressManualActual { id, projectId, weekNumber Int, cumulativeActual Float, enteredById, updatedAt }`, `@@unique([projectId, weekNumber])` → `progress_manual_actuals`
  - `WbsProgressLog { id, wbsId, userId, reportId String?, beforeProgress Int, afterProgress Int, createdAt }` → `wbs_progress_logs`
  - `Issue` + `areaId String?, impact String?, blockedWbsIds String[], solutions Json? /* [{key:"A",content,effort,scheduleImpact,risk}] */, recommendedKey String?, needsCustomerDecision Boolean @default(false), decisionDueDate DateTime?, chosenKey String?`
  - `DiscussionItem` + `areaId String?, reason String?, participants String?, meetingMinuteId String?, relatedWbsIds String[]`
  - `WeeklyReportItem` + `effortDays Float?`
  - `defaults.ts`: `DEFAULT_AREAS: {name:string; children?:string[]}[]`, `DEFAULT_PHASE_CODES: Record<Phase, string[]>` = `{"분석·설계":["1"],"개발":["4"],"테스트":["5.1","5.2","5.3"],"오픈":["5.4"]}`, `DEFAULT_SPRINT_CODE = "3"`, `DEFAULT_SPRINT_STAGES = ["분석","설계","구현","시연"]`, `export type Phase`

- [ ] **Step 1:** `defaults.test.ts` — `DEFAULT_AREAS.map(a=>a.name)` 가 `["설비","인프라","OPCUA","비즈니스프로세스","기능구현"]`, 인프라 children `["네트워크","프린터","스캐너","서버","DB"]`, `DEFAULT_PHASE_CODES` 위 값과 같음.
- [ ] **Step 2:** `npx vitest run src/lib/progress-report/defaults.test.ts` → FAIL(모듈 없음).
- [ ] **Step 3:** `defaults.ts` 작성, 스키마에 위 모델 · 칼럼 추가(모든 새 모델 `projectId` 인덱스 + Project 관계 `onDelete: Cascade`), 로컬 DB 기준 `npx prisma migrate diff`(Prisma 7 옵션은 `npx prisma migrate diff --help` 로 확인)로 SQL 을 만들어 migration.sql 에 저장, `npx prisma db push`(로컬) · `npx prisma generate`.
- [ ] **Step 4:** 테스트 PASS, `npx vitest run src/lib/llm/safe-sql.test.ts src/constants/business-units.test.ts` PASS(비밀 칼럼 없음 — `HIDDEN_TABLES` 변경 불필요).
- [ ] **Step 5:** 커밋 `feat: 고객 진행보고 테이블과 이슈 · 협의 · 주간보고 칼럼을 추가한다`

### Task 2: 날짜 · 계산 순수 함수

**Files:** Create `src/lib/progress-report/{types,dates,calc}.ts`, `dates.test.ts`, `calc.test.ts`

**Interfaces:**
- Produces:
  - `toDay(d: Date | string): string` — Asia/Seoul 기준 `YYYY-MM-DD`
  - `dayDiff(a: string, b: string): number` (b − a, 일)
  - `planPct(start: string, end: string, asOf: string): number` (0~100, 소수 1자리)
  - `type Verdict = "OK" | "RISK" | "LATE"`; `verdict(plan: number, actual: number, end: string, asOf: string): Verdict`
  - `weighted(rows: {weight:number; value:number}[]): number | null` (가중치 합 0 → null)
  - `weeklyPlanSeries(items: BaselineItem[], weekEnds: string[]): number[]` (누계, 각 주 일요일 기준)
  - `areaSummary(tasks: {areaId:string|null; plan:number; actual:number; end:string}[], openIssueAreaIds: string[], asOf: string): Map<string|null, {count, plan, actual, verdict}>` — 단순 평균, 종료 지남 & <100 있으면 LATE, 열린 이슈 있으면 최소 RISK
  - `types.ts`: `BaselineItem {wbsId, code, name, level, parentId, start, end, weight}`, `Cell<T> { value: T | null; field: FieldKey; ref?: string }`

- [ ] **Step 1: 실패 테스트** (`calc.test.ts`, `dates.test.ts`)
  - `toDay(new Date("2026-12-23T15:00:00Z")) === "2026-12-24"`
  - `planPct("2026-12-01","2026-12-24","2026-12-09")` ≈ 37.5 (9/24 일 → 시안 38%)
  - `planPct(s,e,"2026-11-30") === 0`, `planPct(s,e,"2026-12-25") === 100`
  - `verdict(100,48,"2026-12-04","2026-12-09") === "LATE"`, `verdict(38,43,"2026-12-24","2026-12-09") === "OK"`, `verdict(50,40,"2026-12-31","2026-12-09") === "RISK"`, `verdict(50,44.9,...)="RISK"` 경계: 차이 −5 → OK, −15 → RISK, −15.1 → LATE
  - `weighted([{weight:0,value:50}]) === null`
  - `areaSummary`: 설비 작업 1개(plan 0, actual 30) + 열린 이슈 → `RISK`
- [ ] **Step 2:** `npx vitest run src/lib/progress-report` → FAIL
- [ ] **Step 3:** 구현 (`Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Seoul"})` 로 `toDay`)
- [ ] **Step 4:** PASS
- [ ] **Step 5:** 커밋 `feat: 진행보고 계획 % · 판정 계산 함수를 만든다`

### Task 3: 출처 표 · 보고서 모델 · 빈 칸 점검

**Files:** Create `src/lib/progress-report/{fields,build,checks}.ts`, `fields.test.ts`, `build.test.ts`, `checks.test.ts`, `__fixtures__/input-week7.ts`(설계 시안 WBS 값, 실명 없음)

**Interfaces:**
- Consumes: Task 2 전부
- Produces:
  - `REPORT_FIELDS: Record<FieldKey, { label: string; source: string; href: (projectId: string, ref?: string) => string }>` — 설계 4.6 출처 표의 20줄 전부. `FieldKey` 는 `keyof typeof REPORT_FIELDS` (예: `"title"`, `"week"`, `"logo"`, `"wbs.l1"`, `"plan"`, `"phase"`, `"sprint"`, `"milestone"`, `"wbsArea"`, `"weeklyPlan"`, `"weeklyActual"`, `"issue.base"`, `"issue.ext"`, `"disc.base"`, `"disc.ext"`, `"planChange"`, `"thisWeek"`, `"unplanned"`, `"nextPlan"`). href 는 `/dashboard/weekly-report?tab=settings&panel=...`, `/dashboard/wbs`, `/dashboard/issues?id=${ref}`, `/dashboard/discussion-items?id=${ref}`, `/dashboard/projects`, `/dashboard/weekly-report`
  - `interface ReportInput` — collect 결과(프로젝트 시작일 · 기준일 · 주차, 설정, 현재 기준 BaselineItem[] 또는 null, WBS 현재값, 단기 프로젝트, 영역 · 작업 영역, 이슈 · 협의(이번 주 열림/결정), 계획 변경 기록, 주차별 확정 실적 · 수기 실적, 주간 업무보고 항목, 프로젝트 멤버 · 제출자)
  - `buildReport(input: ReportInput): ReportModel` — `ReportModel = { meta, slide1: {gantt, areas, chart}, slide2: {weekly, l1, sprintAreas}, slide3: {issues, summary}, slide4: {discussions, planChanges}, slide5: {thisWeek, unplanned, nextPlan, nextPlanSource:"weekly"|"wbs"} }`, 표시 값은 모두 `Cell`
  - `type Check = { level: "BLOCK" | "WARN"; field: FieldKey; message: string; href: string }`; `runChecks(input: ReportInput): Check[]` — BLOCK/WARN 목록은 설계 4.6 그대로
- [ ] **Step 1: 실패 테스트**
  - `build.test`: fixture 로 `slide1.gantt` 대분류 6줄, 3. 시연 개발 계획 37.5 · 실적 43 · OK, 2. 설비 TAG 협의 LATE, `meta.dDay === 15`, 마일스톤 = 6.1.1~6.1.3 · 6.2.1~6.2.3 + 시연 마감(12/24) 7개
  - `build.test` "모든 칸에 출처": `ReportModel` 을 재귀로 돌아 `{value, field}` 모양 객체의 `field` 가 전부 `REPORT_FIELDS` 에 있음, 그리고 숫자 · 문자열 말단이 `Cell` 밖에 없음(`meta.projectId` 등 허용 목록 제외)
  - `fields.test`: `Object.keys(REPORT_FIELDS).length >= 19`, 모든 href 가 `/dashboard/` 로 시작
  - `checks.test`: 제목 없음 → BLOCK `title`; 대분류 가중치 합 90 → BLOCK `wbs.l1`; 영역 없는 이슈 → BLOCK `issue.ext` + href 에 이슈 id; 로고 없음 → WARN; 1주차 이전 주 → 예외 없이 WARN; 대분류 종료일 null → BLOCK 이고 `buildReport` 는 그 줄 계획을 `null`
- [ ] **Step 2:** FAIL 확인 — `npx vitest run src/lib/progress-report`
- [ ] **Step 3:** 구현. 차주 계획: 주간 업무보고 `NEXT_PLAN` 이 1건 이상이면 그것, 없으면 기준일 다음 주(월~일)와 겹치는 말단 WBS(`nextPlanSource` 로 구분). 이슈 · 협의는 "이번 주 열림 또는 이번 주 결정"만.
- [ ] **Step 4:** PASS
- [ ] **Step 5:** 커밋 `feat: 진행보고 출처 표 · 보고서 모델 · 빈 칸 점검을 만든다`

### Task 4: 계획 기준 비교

**Files:** Create `src/lib/progress-report/baseline.ts`, `baseline.test.ts`

**Interfaces:**
- Produces: `type PlanDiff = { kind: "ADDED"|"REMOVED"|"DATE"|"WEIGHT"|"NAME"; wbsId: string; code: string; before?: Partial<BaselineItem>; after?: Partial<BaselineItem> }`; `snapshotFromWbs(wbs: WbsLike[]): BaselineItem[]`; `diffBaseline(base: BaselineItem[], current: BaselineItem[]): PlanDiff[]`
- [ ] **Step 1:** 테스트 — 종료일 12/24→12/23 → `DATE` 1건; 새 작업 → `ADDED`; 같은 값 → `[]`; 코드만 바뀐(이동) 작업은 wbsId 로 맞춰 `NAME`/`DATE` 없으면 diff 없음
- [ ] **Step 2–4:** FAIL → 구현 → PASS
- [ ] **Step 5:** 커밋 `feat: 진행보고 계획 기준과 WBS 차이를 계산한다`

### Task 5: 권한 도우미 · 데이터 모으기

**Files:** Create `src/lib/progress-report/access.ts`, `access.test.ts`, `collect.ts`

**Interfaces:**
- Produces:
  - `isCustomerAffiliation(a: string | null | undefined): boolean` (CLIENT · HAENGSUNG → true)
  - `getProgressRole(projectId: string, user: AuthUser): Promise<"PM" | "MEMBER" | "CUSTOMER">` (ADMIN → PM, affiliation 고객 → CUSTOMER 가 OWNER/MANAGER 보다 우선하지 않음: PM 판정 먼저)
  - `assertPm(projectId, user): Promise<NextResponse | null>` (403 "진행보고 관리 권한이 없습니다.")
  - `collectReportInput(projectId: string, weekNumber: number, asOf?: string): Promise<ReportInput>` — 프로젝트 · 설정 · 최신 기준 · WBS(flat) · 단기 · 영역 · 작업 영역 · 이슈 · 협의 · 기준 변경 · 스냅숏 실적 · 수기 실적 · 그 주 `WeeklyReport`(+items, user) · 멤버. 주 범위는 `getProjectWeekDateRange`(`src/app/dashboard/weekly-report/constants.ts`) 를 쓴다(같은 주차 정의).
- [ ] **Step 1:** `access.test` — `isCustomerAffiliation` 6개 값 표; prisma mock 으로 OWNER → PM, MEMBER+CLIENT → CUSTOMER, MEMBER+DEVELOPER → MEMBER
- [ ] **Step 2–4:** FAIL → 구현 → PASS
- [ ] **Step 5:** 커밋 `feat: 진행보고 권한 판정과 데이터 모으기를 만든다`

### Task 6: 주간 업무보고 → WBS 반영 · 입력 손질

**Files:**
- Create: `src/lib/progress-report/apply-weekly.ts`, `apply-weekly.test.ts`, `src/app/dashboard/weekly-report/components/WbsQuickPick.tsx`
- Modify: `src/app/api/weekly-reports/[id]/route.ts`(PATCH 에서 `status === "SUBMITTED"` 일 때 호출), `src/app/api/weekly-reports/[id]/items/route.ts` · `[itemId]/route.ts`(`effortDays`), `src/lib/api.ts`(`weeklyReportItems.create/update` 에 `effortDays?: number | null`), `src/hooks/useWeeklyReports.ts`(같은 타입), `ItemModal.tsx`(WbsQuickPick 끼우기, `isAdditional` 일 때 공수 입력)

**Interfaces:**
- Produces: `applyWeeklyReportToWbs(reportId: string, userId: string, now?: Date): Promise<{ updated: number }>` — 그 보고서 `PREVIOUS_RESULT` 중 `linkedWbsId` 있는 항목마다 WBS `progress` 를 항목 진행률로, 0 초과면 `actualStartDate` 없을 때 `now`, 100 이면 `actualEndDate = now`; 값이 바뀐 것만 `WbsProgressLog` 기록. 트랜잭션.
- `WbsQuickPick` props: `{ projectId: string; userId: string; weekStart: string; weekEnd: string; onPick(w: { id: string; code: string; name: string; progress: number }): void }` — 내 담당(`WbsAssignee`) 말단 WBS 중 그 주와 기간이 겹치는 것.
- [ ] **Step 1:** `apply-weekly.test` (prisma mock) — 진척 50→85 로그 1건; 같은 WBS 를 A(60) 후 B(70) 제출 → 최종 70, 로그 2건; 100 → `actualEndDate` 설정; 연결 없는 항목 무시
- [ ] **Step 2–4:** FAIL → 구현 → PASS
- [ ] **Step 5:** `npx vitest run src/app/dashboard/weekly-report src/app/api/route-auth.test.ts` PASS(기존 주차 화살표 · 실적 상태 테스트 포함)
- [ ] **Step 6:** `npm run dev:local` 에서 주간보고 항목 추가 → 이번 주 내 WBS 고르기 → 제출 → WBS 진척 반영 확인
- [ ] **Step 7:** 커밋 `feat: 주간 업무보고 제출 시 연결된 WBS 진척을 반영하고 공수 칸을 추가한다`

### Task 7: 이슈 · 협의 확장

**Files:**
- Create: `src/app/dashboard/issues/components/IssueProgressFields.tsx`, `src/app/dashboard/discussion-items/components/DiscussionProgressFields.tsx`, `src/lib/progress-report/solutions.ts` + `solutions.test.ts`
- Modify: `src/app/api/issues/route.ts` · `[id]/route.ts`, `src/app/api/discussion-items/route.ts` · `[id]/route.ts`(새 칼럼 읽기 · 쓰기, `areaId` 는 같은 프로젝트 영역인지 확인), `src/lib/api.ts`(`issues.create` 파라미터), `src/hooks/useIssues.ts`, `issues/page.tsx` 와 `DiscussionItemModal.tsx` 에 컴포넌트 끼우기(본문 늘리지 않음), `src/lib/llm/schema-info.ts`(새 칼럼 설명), `src/lib/chat-tools/entities/specs-records.ts`(이슈 · 협의 필드 목록에 영역 · 영향 · 해결책)
- [ ] **Step 1:** `solutions.test` — `parseSolutions(json: unknown): Solution[]` 가 잘못된 JSON · 빈 배열 · key 중복을 걸러 내고, `recommendedKey` 가 목록에 없으면 `validateIssueProgress` 가 "권장안이 해결책 목록에 없습니다" 반환
- [ ] **Step 2–4:** FAIL → 구현 → PASS
- [ ] **Step 5:** 영역 선택: 2단계 select(영역 → 세부, 세부는 하위가 있을 때만). 해결책 편집: 행 추가/삭제, 안 · 내용 · 추가 공수 · 일정 영향 · 단점, 권장안 라디오. 고객사 결정 필요 체크 시 결정 기한 필수.
- [ ] **Step 6:** `npx vitest run src/app/api src/lib/chat-tools src/lib/llm` PASS, dev:local 에서 이슈 1건 · 협의 1건 저장 후 다시 열어 값 유지 확인
- [ ] **Step 7:** 커밋 `feat: 이슈 · 협의에 문제 영역과 해결책 · 결정 정보를 추가한다`

### Task 8: 진행보고 설정 API

**Files:** Create `src/app/api/progress-report/{settings,areas,sprints,wbs-areas,manual-actuals,baseline,logo,input-status}/route.ts`; Modify `src/lib/api.ts`(`progressReport` 묶음), Create `src/hooks/useProgressReport.ts`

**Interfaces:**
- 모든 라우트 `?projectId=` 필수, GET = 프로젝트 멤버 중 고객사 아님, PUT/POST = `assertPm`.
- `settings` GET → `{ title, logoUrl, phaseMap, milestoneInclude, milestoneExclude }` (설정 행 없으면 `defaults.ts` + WBS 코드로 채운 값, 저장 안 함) / PUT 같은 모양
- `areas` GET → 트리(없으면 빈 배열) / POST `{ seed: true }` → 영역이 하나도 없을 때만 `DEFAULT_AREAS` 로 만든다(설정 화면 "초기값으로 만들기" 버튼, 영역이 없으면 채울 것 BLOCK) / PUT 전체 교체(사용 중인 영역 삭제는 409 "이슈 · 협의 · 작업에서 쓰는 영역입니다")
- 시연 개발 작업의 초기 영역 배정(설계 4.2 의 추측 값)은 PM 이 설정 > 작업별 영역에서 넣는다. 코드에 WBS 코드 · 프로젝트를 박지 않는다
- `sprints` GET/PUT `[{wbsId, deadline, stages}]`; `wbs-areas` PUT `[{wbsId, areaId|null}]`
- `manual-actuals` GET/PUT `[{weekNumber, cumulativeActual}]` — 스냅숏 있는 주차는 400
- `baseline` GET → `{ current: {version, createdAt} | null, original: ... , pending: PlanDiff[], history: [{version, reason, decidedAt, meetingMinuteId}] }` / POST `{ reason?, decidedAt?, meetingMinuteId? }` — 첫 기준이면 version 1, 아니면 pending 이 있을 때만 version+1(사유 필수)
- `logo` POST FormData `file` → `saveUpload("progress-report/<projectId>/logo.<ext>")`, 이미지 확장자만
- `input-status` GET `?week=` → 멤버별 `{userId, name, submitted: boolean}`
- [ ] **Step 1:** `src/app/api/progress-report/progress-report-auth.test.ts` — 각 route.ts 소스에 `assertPm(` 가 PUT/POST 에 있고, GET 에 고객사 차단(`getProgressRole`)이 있는지 소스 검사(route-auth.test 방식)
- [ ] **Step 2–4:** FAIL → 구현 → PASS, `npx vitest run src/app/api/route-auth.test.ts` PASS
- [ ] **Step 5:** 커밋 `feat: 진행보고 설정 · 계획 기준 API 를 만든다`

### Task 9: 보고서 생성 · 확정 API

**Files:** Create `src/app/api/progress-report/report/route.ts`, `report/confirm/route.ts`, `report/report-route.test.ts`

**Interfaces:**
- `GET /api/progress-report/report?projectId&week` →
  - PM · MEMBER: 스냅숏 있으면 `{ model, confirmed: {at, by}, checks: [] }`, 없으면 `{ model: buildReport(collect), checks: runChecks(collect), confirmed: null }`
  - CUSTOMER: 스냅숏 있으면 `{ model, confirmed }`(checks 없음), 없으면 404 `{ error: "아직 확정되지 않은 주차입니다." }`
- `POST /report/confirm { projectId, week }` (PM): 이번 주 · 지난주만(그 외 400 "이번 주와 지난주만 확정할 수 있습니다"), `checks` 에 BLOCK 있으면 409 `{ error, checks }`, 아니면 스냅숏 upsert. `DELETE` = 확정 취소.
- [ ] **Step 1:** 테스트(prisma · collect mock) — CUSTOMER 초안 404, CUSTOMER 확정본 200 · checks 없음, BLOCK 있을 때 confirm 409, 3주 전 confirm 400
- [ ] **Step 2–4:** FAIL → 구현 → PASS
- [ ] **Step 5:** 커밋 `feat: 고객 진행보고 생성 · 확정 API 를 만든다`

### Task 10: 화면 — 탭 · 고객 진행보고 · 설정

**Files:**
- Create: `src/app/dashboard/weekly-report/components/WeeklyReportTabs.tsx`, `progress/components/*`(파일 구조 참고), `progress/types.ts`, `progress/components/ReportPreview.test.tsx`
- Modify: `src/app/dashboard/weekly-report/page.tsx`(탭만 추가, 기존 목록 · 상세는 "주간 업무보고" 탭 안 그대로), `components/index.ts`

**Interfaces:**
- 탭은 `to-be/page.tsx` 의 `role="tablist"` 모양, URL `?tab=report|progress|settings` 유지(채울 것 href 가 `tab=settings&panel=` 로 들어옴). 고객사는 설정 탭 숨김.
- `ReportPreview` props `{ model: ReportModel; projectId: string; showSources: boolean }` — 16:9 슬라이드 5장, 시안 v8 배치. `showSources` 면 값이 `null` 인 칸은 회색 "-" 이고 클릭 시 `REPORT_FIELDS[field].href(projectId, ref)` 로 이동.
- `CheckList` props `{ checks: Check[] }` — BLOCK 위, WARN 아래, 줄마다 바로가기. 정보카드는 `StatStrip`(확정 막음 n · 경고 n · 확정 상태).
- [ ] **Step 1:** `ReportPreview.test` — fixture 모델 렌더 시 "MES 고도화" 제목 · 슬라이드 5개 · 7주차 열에 `#E4ECFF` 스타일, null 칸 클릭 시 router push 가 href 로 호출
- [ ] **Step 2–4:** FAIL → 구현 → PASS
- [ ] **Step 5:** `npx vitest run src/components/ui/stat-tile.test.tsx src/lib/design-rules` PASS(파스텔 · 카드 규칙)
- [ ] **Step 6:** dev:local + Aside 로 `/dashboard/weekly-report?tab=progress` 열어 5장 · 채울 것 목록 · 바로가기 이동 · 설정 저장 후 재생성 확인, 고객사 계정(로컬 CLIENT 사용자)으로 설정 탭 숨김 · 미확정 안내 확인
- [ ] **Step 7:** 커밋 `feat: 주간 업무보고에 고객 진행보고 · 진행보고 설정 탭을 추가한다`

### Task 11: PPTX 내려받기

**Files:** Create `src/lib/progress-report/pptx/{render,slides-1-2,slides-3-5,style}.ts`, `render.test.ts`, `src/app/api/progress-report/report/pptx/route.ts`; Modify `package.json`(`pptxgenjs`)

**Interfaces:**
- `renderPptx(model: ReportModel, logo: Uint8Array | null): Promise<Buffer>` — 16:9, 슬라이드 5장(넘치는 이슈 · 협의는 같은 제목으로 다음 장). 표 = pptxgenjs 기본 표, 차트 = 막대(계획 #0070C0 · 실적 #FF0000) + 선(달성률 #55B669, 보조 축) 콤보, 간트 = 도형. 값 `null` 은 "-".
- `GET /report/pptx?projectId&week` — report GET 과 같은 권한 · 같은 모델(확정본 우선), `Content-Disposition` 파일명 RFC 5987 인코딩.
- [ ] **Step 1:** `render.test` — 결과 zip 에 `ppt/slides/slide1.xml`~`slide5.xml`, `ppt/charts/chart*.xml` 1개 이상, slide2 XML 에 `E4ECFF` 와 `Pretendard` 포함(JSZip 은 pptxgenjs 의존성으로 들어옴)
- [ ] **Step 2–4:** FAIL → 구현 → PASS
- [ ] **Step 5:** dev:local 에서 내려받아 PowerPoint 로 열고 표 · 차트가 편집 가능한지 확인
- [ ] **Step 6:** 커밋 `feat: 고객 진행보고를 PPTX 로 내려받는다`

### Task 12: 마무리 검증

- [ ] `npx tsc --noEmit`, `npx vitest run`, `npm ci --dry-run` 전부 통과(pre-push 와 같음)
- [ ] 변경 파일 300줄 · JSDoc 머리말 확인: `git diff --name-only main | xargs wc -l`
- [ ] 운영 적용 메모: `docs/guides/deployment.md` 절차대로 마이그레이션 SQL 을 배포 전 운영 DB 에 적용해야 함을 PR/커밋 설명에 적는다(적용 자체는 오빠 지시 때)
- [ ] 첫 사용 순서(운영, PM): 진행보고 설정 → 보고서 제목 · 로고 → 영역 확인(초기값 자동) → 작업별 영역(시연 개발 초기 배정 확인) → 1~6주차 수기 실적 → 기준 확정 → 고객 진행보고 탭에서 채울 것 비우기 → 확정 → PPTX

## 구현 메모 (2026-12-09)

### 배포 전에 할 일

1. 운영 DB 에 `prisma/migrations/20261209120000_progress_report/migration.sql` 을 먼저 적용한다. 배포 스크립트는 DB 구조를 바꾸지 않는다. 적용하지 않고 배포하면 이슈 · 협의 · 주간보고 조회가 없는 칼럼 오류로 깨진다.
2. 새 의존성 `pptxgenjs` 가 들어갔다. 배포 때 `npm ci` 가 설치한다.
3. 새 메뉴는 없다. 주간 업무보고 화면 안의 탭이다.
4. 배포 뒤 PM 이 진행보고 설정에서 처음 한 번 넣을 것:
   - 보고서 제목 · 로고
   - 단계 배치 · 단기 프로젝트는 초기값을 확인한 뒤 저장한다.
   - 문제 영역은 "초기값으로 만들기"로 만든다.
   - 작업별 영역을 배정한다.
   - 계획 기준을 처음 확정한다.
   - 1~6주차 수기 실적을 넣는다.

### 계획과 다르게 정한 것

- `sprints` · `wbs-areas` 라우트는 따로 만들지 않았다. `settings` PUT 의 `sprints` · `wbsAreas` 키로 합쳤다.
- `role` 라우트를 더했다. 화면이 설정 탭과 확정 버튼을 보일지 정할 때 쓴다. 실제 막기는 각 API 가 한다.
- 고객사가 주차를 정하지 않고 열면 가장 최근 확정 주차를 보여 준다.
- PPTX 파일 이름에 고객사 이름을 코드로 넣지 않았다. 보고서 제목으로 만든다(예: `MES_고도화_행성_오창_진행보고_7주차.pptx`).
- `specs-records.ts` 는 바꾸지 않았다. 이슈 · 협의 채팅 도구는 삭제만 하고 필드 목록이 비어 있다.
- 채울 것 바로가기로 이슈 · 협의 화면에 `?id=` 를 붙여 들어오면 그 항목의 수정 창이 열린다(`QueryParamWatcher`).
- 채울 것 문장에 들어가는 목록은 앞 10개와 "외 n개"로 줄인다.
- 마일스톤이 12개를 넘으면 경고를 낸다. 하루짜리 말단 작업이 모두 마일스톤으로 잡히기 때문이다.
- 주간보고 항목의 WBS 연결은 같은 프로젝트 WBS 만 받는다. 제출 반영도 같은 프로젝트 WBS 만 바꾸고, 바꾼 뒤 상위 WBS 진척을 다시 계산한다.
- 제출(상태 변경)과 WBS 반영은 한 트랜잭션이다. 반영이 실패하면 제출도 되돌려 다시 제출할 때 재시도된다.
- 보고서 · PPTX · 입력 현황 API 는 1 ~ 마지막 주차(이번 주와 종료일 주차 중 큰 값)만 받는다.
- 확정 취소도 다시 확정할 수 있는 이번 주 · 지난주만 된다.

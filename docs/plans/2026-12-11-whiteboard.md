# 화이트보드 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development (read and follow C:/Users/hsyou/.agents/skills/subagent-driven-development/SKILL.md) (recommended) or executing-plans (read and follow C:/Users/hsyou/.agents/skills/executing-plans/SKILL.md) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 원재료(글 · 그림 · 문서) 조각을 프로젝트 공용 보드에 쌓고, 골라서 AI 로 분류해 요구사항 · 이슈사항 · 협의요청 · TASK 후보를 만들고, 사람이 승인한 후보만 등록하며 조각을 근거로 남긴다.

**Architecture:** 새 Prisma 모델 4개(조각 · 분류 실행 · 후보 · 근거 연결) + `src/lib/whiteboard/` 서버 로직 + `/api/whiteboard/*` 라우트 + `/dashboard/whiteboard` 화면(A안 좌우). AI 는 `getUserLLM` 에 그림 입력을 더해 쓰고, 등록은 기존 서비스(`createFieldIssue` · `createDiscussionItem` · `createTask`)와 요구사항 라우트에서 떼어 낸 `createCustomerRequirement` 를 부른다.

**Tech Stack:** Next.js 16.1 App Router, React 19, Prisma 7(PrismaPg), PostgreSQL 18, TanStack Query 5, Vitest 2(jsdom).

**Spec:** `docs/specs/2026-12-11-whiteboard-design.md` (실행자는 이 계획과 함께 읽는다)

## Global Constraints

- 모든 새 파일 상단에 한국어 JSDoc(`@file` · `@description` · `초보자 가이드:`). 파일 300줄 넘으면 나눈다. import 는 `@/*`.
- 모든 API 핸들러: `const { user, error } = await requireAuth(); if (error) return error;` + `assertProjectAccess(projectId, user)`. 조각 · 후보 · 실행 id 로 들어오면 그 행의 projectId 로 검사한다. `src/app/api/route-auth.test.ts` 가 통과해야 한다.
- 근거 파일은 `private/whiteboard/<pieceId>.<ext>` 에만 저장하고 인증 라우트로만 내준다. 공개 `/api/uploads` 는 이미 `private/` 를 404 로 막는다(`src/app/api/uploads/[...path]/route.ts`) — 이 동작을 지키는 테스트를 Task 3 에 둔다.
- 승인 없이 어떤 엔티티도 만들지 않는다. 등록된 후보의 근거 조각은 지우지 못한다.
- 메뉴: 코드 `WHITEBOARD`, 이름 "화이트보드", 주소 `/dashboard/whiteboard`, 아이콘 `developer_board`.
- 분류 대상 키: `REQUIREMENT` · `FIELD_ISSUE` · `DISCUSSION` · `TASK` · `NONE`(기타).
- UI: 정보카드는 `StatStrip` · `StatTile`(`@/components/ui`)만. 파스텔 금지(`bg-색-500/10` 형식). 다크모드는 `dark:` 와 라이트 색을 같이 쓴다. 리스트 규칙 `docs/design/list-page-style.md`.
- 커밋: `feat:`/`fix:` + 한국어 요약, 한 커밋 한 변경. `src/lib/chat-agent/*` 의 기존 미커밋 변경은 스테이징하지 않는다.
- 테스트 · 실험은 로컬 DB(`npx next dev -p 3005` 또는 `npm run dev:local`). `npm run dev` 는 운영 DB 다.

## Review Focus

1. **늦게 끝난 분류 실행:** A 가 조각 1·2 로 분류(RUNNING) 중에 B 가 조각 2 로 다시 분류하면, A 의 실행이 나중에 끝나도 조각 2 를 근거로 한 A 의 후보는 SUPERSEDED 로 저장돼야 한다 (중복 등록 방지). → Task 4 테스트.
2. **동시 승인:** 같은 후보를 두 사람이 동시에 승인해도 엔티티는 한 건만 생긴다. → Task 5 테스트.
3. **AI 응답이 엉망일 때:** JSON 이 아니거나, 선택하지 않은 조각 id 를 근거로 대거나, 모르는 유형을 쓰면 그 후보만 버리고 나머지는 살린다. 하나도 못 살리면 실행은 ERROR 와 이유를 남긴다. → Task 4 테스트.
4. **아주 긴 붙여넣기:** 메신저 대화 수십 KB 를 붙여도 저장은 되고(조각당 글 50,000자 상한, 넘으면 400 과 안내), AI 에는 실행당 글 합계 60,000자까지만 보내고 잘린 조각을 실행 기록에 남긴다. → Task 3 · 4 테스트.
5. **그림을 못 읽는 AI 설정:** 그림 입력을 지원하지 않는 설정이어도 실행이 실패하지 않고, 그림 조각을 근거로 가진 후보에 `imageUnread: true` 가 붙어 화면에 "그림은 읽지 못함" 이 보인다. → Task 2 · 4 테스트.

---

### Task 1: 데이터 모델 · 마이그레이션 · 메뉴 등록

**Files:**
- Modify: `prisma/schema.prisma` (끝에 화이트보드 블록, `Project` · `User` 에 역관계)
- Create: `prisma/migrations/20261211120000_whiteboard/migration.sql`
- Modify: `src/lib/menu/menu-config.ts` (`MENU_REGISTRY` 에 WHITEBOARD, `DEFAULT_MENU_LAYOUT` 루트의 `"AI_CHAT"` 앞)
- Test: `src/app/dashboard/components/DashboardSidebar.test.ts` (기존 검사 통과 확인)

**Interfaces — Produces:**
- `WhiteboardPiece` (`whiteboard_pieces`): id, projectId, kind String(TEXT|IMAGE|FILE), title String?, text String?, storageKey String?, fileName String?, mimeType String?, size Int?, segments Json @default("[]"), createdById, createdAt, updatedAt, archivedAt DateTime?. @@index([projectId, archivedAt])
- `WhiteboardRun` (`whiteboard_runs`): id, projectId, pieceIds String[], status String @default("RUNNING")(RUNNING|DONE|ERROR), model String?, error String?, notes Json @default("[]")(잘린 조각 · 버린 후보 이유), requestedById, requestedByName, startedAt @default(now()), completedAt?. @@index([projectId, startedAt])
- `WhiteboardCandidate` (`whiteboard_candidates`): id, runId(→Run, Cascade), projectId, type String, title String, fields Json, reason String?, status String @default("PENDING")(PENDING|APPROVING|APPROVED|DISCARDED), discardReason String?(USER|SUPERSEDED), imageUnread Boolean @default(false), similar Json @default("[]"), entityType String?, entityId String?, entityCode String?, claimedAt DateTime?, decidedById String?, decidedAt DateTime?, createdAt, updatedAt. @@index([projectId, status]) @@index([entityType, entityId])
- `WhiteboardEvidence` (`whiteboard_evidence`): id, candidateId(→Candidate, Cascade), pieceId(→Piece, **Restrict**), quote String?. @@unique([candidateId, pieceId]) @@index([pieceId])
- 마이그레이션 SQL 끝에 메뉴 행 (기존 `20261110200000_to_be_design` 형식):
  `INSERT INTO "menu_category_items" ("menuCode","categoryCode","sortOrder","updatedAt") VALUES ('WHITEBOARD','__ROOT__',(SELECT COALESCE((SELECT "sortOrder" FROM "menu_category_items" WHERE "menuCode"='DISCUSSION'),130) + 5),CURRENT_TIMESTAMP) ON CONFLICT ("menuCode") DO NOTHING;` + USER · GUEST 권한 행 `ON CONFLICT DO NOTHING`.

- [ ] **Step 1:** 스키마 블록 작성 후 `npx prisma validate` → "The schema ... is valid".
- [ ] **Step 2:** `npx prisma migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --script` 로 DDL 을 뽑아 **화이트보드 테이블 4개 · 인덱스 · 외래키만** migration.sql 에 넣고(다른 표 변경이 섞여 나오면 빼고 보고) 메뉴 INSERT 를 덧붙인다.
- [ ] **Step 3:** 로컬 DB 에 적용 `npx prisma db execute --file prisma/migrations/20261211120000_whiteboard/migration.sql` (이 저장소는 `_prisma_migrations` 로 추적하지 않는다 — `migrate deploy` 는 예전 마이그레이션까지 다시 돌리므로 쓰지 않는다). 그다음 `npx prisma generate` 와 `npx prisma migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --exit-code` 로 화이트보드 차이가 0 인지 확인.
- [ ] **Step 4:** 메뉴 등록 후 `npx vitest run src/app/dashboard/components src/lib/menu` → PASS.
- [ ] **Step 5:** Commit `feat: 화이트보드 데이터 모델과 메뉴를 더한다`.

### Task 2: AI 에 그림을 보내는 입력

**Files:**
- Modify: `src/lib/llm/client-base.ts`, `src/lib/llm/clients/chatgpt.ts`, `src/lib/llm/clients/openai-compatible.ts`, `src/lib/llm/clients/fallback.ts`, `src/lib/llm/user-llm.ts`
- Test: `src/lib/llm/clients/chatgpt.test.ts`, `openai-compatible.test.ts`, `fallback.test.ts` (기존 파일에 케이스 추가)

**Interfaces — Produces:**
- `export interface LLMImage { mimeType: string; base64: string; label: string }` (`client-base.ts`)
- `LLMClient.supportsImages: boolean` (기본 false), `LLMClient.generateWithImages(prompt: string, systemPrompt: string, images: LLMImage[]): Promise<string>` (기본: `images` 무시하고 `generate` 호출 — 호출자는 `supportsImages` 로 판단)
- ChatGPT: 사용자 메시지 content 에 `{ type: "input_text", text }` 다음 그림마다 `{ type: "input_image", image_url: "data:<mime>;base64,<b64>" }`. supportsImages=true.
- OpenAI 호환: `{ role: "user", content: [{ type: "text", text }, { type: "image_url", image_url: { url: "data:..." } }] }`. supportsImages=true.
- Fallback: `supportsImages` = primary 값, `generateWithImages` 를 `run()` 으로 감싼다.
- `UserLLM` 성공형에 `generateWithImages(prompt, systemPrompt, images): Promise<string>` 과 `supportsImages: boolean` 추가.

- [ ] **Step 1: 실패 테스트** — `chatgpt.test.ts`: fetch 를 모킹하고 `generateWithImages("분류해", "sys", [{mimeType:"image/png", base64:"AAA", label:"p1"}])` 호출 시 보낸 body 의 `input[0].content` 가 `[{type:"input_text",text:"분류해"},{type:"input_image",image_url:"data:image/png;base64,AAA"}]` 인지. `openai-compatible.test.ts`: `messages[1].content[1]` 이 `{type:"image_url",image_url:{url:"data:image/png;base64,AAA"}}`. `fallback.test.ts`: primary 가 ChatGptAuthError 를 던지면 fallback 의 `generateWithImages` 가 같은 images 로 불린다.
- [ ] **Step 2:** `npx vitest run src/lib/llm` → 새 케이스 FAIL.
- [ ] **Step 3:** 구현. 기존 `generate` 경로는 바꾸지 않는다.
- [ ] **Step 4:** `npx vitest run src/lib/llm` → PASS.
- [ ] **Step 5:** Commit `feat: AI 호출에 그림 입력을 더한다`.

### Task 3: 조각 저장 · 권한 · API

**Files:**
- Create: `src/lib/whiteboard/pieces.ts`, `src/lib/whiteboard/piece-rules.ts`, `src/lib/whiteboard/piece-rules.test.ts`
- Create: `src/app/api/whiteboard/pieces/route.ts` (GET 목록 · POST 생성), `src/app/api/whiteboard/pieces/[id]/route.ts` (PATCH 고치기 · 보관/되살리기, DELETE), `src/app/api/whiteboard/pieces/[id]/file/route.ts` (GET 원본)
- Test: `src/app/api/uploads/[...path]/route.test.ts` 에 `private/whiteboard/x.png` → 404 케이스 추가

**Interfaces — Produces:**
- `piece-rules.ts`:
  - `export const MAX_PIECE_TEXT = 50_000`, `export const IMAGE_TYPES = ["image/png","image/jpeg","image/webp","image/gif"]`, `export const MAX_IMAGE_BYTES = 5 * 1024 * 1024`
  - `export function piecePermissions(p: { createdById: string }, user: { id: string; role: string }, usage: { usedAsEvidence: boolean; usedByApproved: boolean }): { canArchive: true; canDelete: boolean; canEdit: boolean }` — canDelete = (본인 || ADMIN) && !usedAsEvidence, canEdit = 본인 && !usedByApproved.
  - `export type PieceStatus = "NEW" | "CANDIDATE" | "REGISTERED" | "DONE"`, `export function pieceStatus(cands: { status: string }[]): PieceStatus` — 후보 없음→NEW, PENDING/APPROVING 하나라도→CANDIDATE, APPROVED 하나라도→REGISTERED, 그 밖→DONE (APPROVED 가 PENDING 보다 우선하지 않는다: PENDING 있으면 CANDIDATE).
- `pieces.ts`: `createTextPiece(projectId, userId, { title?, text })`, `createFilePiece(projectId, userId, file: File, title?)`(그림은 저장만, 문서는 `extractDocument` 로 segments + text), `listPieces(projectId, { status?, mine?, q?, archived? }, userId)` → 각 조각에 `status`, `entities: {type, code, title, id}[]`, `permissions`, `createdByName` 를 붙여 돌려준다.
- 원본 라우트: 조각의 projectId 로 `assertProjectAccess` 후 `Content-Type` 은 저장된 mimeType, `Cache-Control: private, no-store`.

- [ ] **Step 1: 실패 테스트** `piece-rules.test.ts`: 남의 조각 → canDelete=false, ADMIN·근거 아님 → true, 본인·근거 사용 중 → false; 본인·등록된 근거 → canEdit=false; `pieceStatus([{status:"APPROVED"},{status:"PENDING"}])` → "CANDIDATE", `[{status:"APPROVED"},{status:"DISCARDED"}]` → "REGISTERED", `[{status:"DISCARDED"}]` → "DONE", `[]` → "NEW". 업로드 라우트 테스트: `private/whiteboard/x.png` → 404.
- [ ] **Step 2:** `npx vitest run src/lib/whiteboard src/app/api/uploads` → FAIL.
- [ ] **Step 3:** 구현. POST 는 `multipart/form-data`(file, title, projectId) 와 JSON(projectId, title, text) 둘 다 받는다. 글 50,000자 초과 → 400 "글은 50,000자까지 넣을 수 있습니다. 나눠서 넣어 주세요." DELETE 는 파일도 지운다.
- [ ] **Step 4:** `npx vitest run src/lib/whiteboard src/app/api` → PASS (route-auth 포함).
- [ ] **Step 5:** Commit `feat: 화이트보드 조각 저장 API 를 더한다`.

### Task 4: AI 분류 실행

**Files:**
- Create: `src/lib/whiteboard/candidate-schema.ts`(+`.test.ts`), `src/lib/whiteboard/classify.ts`(+`.test.ts`), `src/lib/whiteboard/prompt.ts`
- Create: `src/app/api/whiteboard/runs/route.ts` (POST 실행 시작 · GET 실행+후보 목록)

**Interfaces — Consumes:** Task 1 모델, Task 2 `getUserLLM().generateWithImages/supportsImages`, Task 3 `IMAGE_TYPES`.
**Interfaces — Produces:**
- `export type CandidateType = "REQUIREMENT" | "FIELD_ISSUE" | "DISCUSSION" | "TASK" | "NONE"`
- `export const FIELD_SPECS: Record<CandidateType, { required: string[]; optional: string[]; label: string }>`
  - REQUIREMENT: required [functionName, content], optional [category, requester, requestDate, toBeCode]
  - FIELD_ISSUE: required [title], optional [description, category, issuer, assignee, targetDate, requirementCode]
  - DISCUSSION: required [title, stage, options], optional [description, priority, requesterName, dueDate] — `createDiscussionItem` 이 선택지 2개 이상을 요구하므로 options(`{label, description?}[]`, 2개 이상)를 필수로 둔다. stage 는 `DiscussionStage` enum 값만.
  - TASK: required [title], optional [description, assigneeName, priority, startDate, dueDate]
  - NONE: required [], optional []
- `export function parseCandidates(raw: string, allowedPieceIds: string[]): { candidates: ParsedCandidate[]; dropped: { index: number; reason: string }[] }` — `ParsedCandidate = { type; title; fields: Record<string, unknown>; reason?: string; sources: { pieceId: string; quote?: string }[] }`. 코드블록(\`\`\`json) 감싸기 허용. 허용 필드 밖 키는 버린다. sources 가 비거나 허용 밖 id 면 그 후보를 버린다.
- `export function missingFields(type: CandidateType, fields: Record<string, unknown>): string[]`
- `classify.ts`:
  - `startRun(projectId: string, pieceIds: string[], user: { id: string; name: string }): Promise<{ runId: string }>` — 1~20개, 보관 안 된 같은 프로젝트 조각만. 트랜잭션: `lockProjectWrites` → 그 조각을 근거로 가진 PENDING 후보를 `DISCARDED/SUPERSEDED` → Run(RUNNING) 생성. 그 뒤 `void executeRun(runId, user.id)` (회의록 분석과 같은 비동기 방식).
  - `executeRun(runId, userId)`: 글 합계 60,000자 · 그림 8장까지 담고 잘린 것은 `notes` 에. AI 미지원이면 그림 대신 "[그림: 파일명 — 읽지 못함]" 줄. 결과 저장 트랜잭션에서 **더 늦게 시작한 실행의 pieceIds 와 겹치는 근거를 가진 후보는 SUPERSEDED 로 저장**(Review Focus 1). 비슷한 항목(`similar`): 같은 프로젝트 대상 테이블에서 제목/기능명이 정규화(공백 · 대소문자 제거) 후 서로 포함되는 상위 3건 `{type, id, code, title}`.
  - `listRuns(projectId, { mine?: boolean; userId })`: 처리 안 된 후보가 있는 실행 + 최근 20개 실행, 후보 · 근거 조각 요약 포함.
- `prompt.ts`: `buildClassifyPrompt(pieces, members: string[], stages: string[]): { system: string; user: string }` — 응답 형식 JSON `{"candidates":[{"type","title","fields","reason","sources":[{"pieceId","quote"}]}]}` 명시, 조각마다 `[piece:<id>] (종류, 넣은 사람, 시각)` 머리줄.

- [ ] **Step 1: 실패 테스트** `candidate-schema.test.ts`: (a) `\`\`\`json` 로 감싼 정상 응답 → 후보 2건, (b) sources 에 허용 밖 id → 그 후보 dropped("근거 조각이 선택 범위 밖"), (c) type "MEETING" → dropped, (d) JSON 아님 → candidates 0 · dropped 1("AI 응답을 읽지 못함"), (e) `missingFields("DISCUSSION", {title:"x", stage:"DESIGN", options:[{label:"A"}]})` → ["options"]. `classify.test.ts`(prisma · LLM 모킹): (f) startRun 이 겹치는 PENDING 후보를 SUPERSEDED 로 바꾼다, (g) 실행 A(조각1·2) 진행 중 실행 B(조각2) 가 시작된 뒤 A 가 끝나면 조각2 근거 후보는 SUPERSEDED, 조각1 만 근거인 후보는 PENDING, (h) supportsImages=false 일 때 그림 조각 근거 후보 `imageUnread=true` 이고 실행은 DONE, (i) 글 합계 60,000자 초과 시 notes 에 잘린 조각 id.
- [ ] **Step 2:** `npx vitest run src/lib/whiteboard` → FAIL.
- [ ] **Step 3:** 구현.
- [ ] **Step 4:** `npx vitest run src/lib/whiteboard src/app/api` → PASS.
- [ ] **Step 5:** Commit `feat: 화이트보드 AI 분류 실행을 더한다`.

### Task 5: 후보 고치기 · 버림 · 승인 등록

**Files:**
- Create: `src/lib/services/customerRequirementService.ts`(+`.test.ts`) — `src/app/api/customer-requirements/route.ts` POST 의 번호 부여 · 생성 · 알림을 옮기고 라우트는 이 함수를 부른다.
- Create: `src/lib/whiteboard/approve.ts`(+`.test.ts`)
- Create: `src/app/api/whiteboard/candidates/[id]/route.ts` (PATCH: `{ type?, title?, fields? }` 고치기 또는 `{ discard: true }`), `src/app/api/whiteboard/candidates/[id]/approve/route.ts` (POST), `src/app/api/whiteboard/runs/[id]/approve-all/route.ts` (POST)

**Interfaces — Produces:**
- `createCustomerRequirement(input: { projectId: string; functionName: string; content: string; category?; requestDate?; requester?; solution?; applyStatus?; remarks?; toBeCode? }): Promise<{ success: true; data: CustomerRequirement } | { success: false; error: string; status: number }>`
- `approveCandidate(candidateId: string, user: { id: string; name: string }): Promise<{ entityType: CandidateType; entityId: string; entityCode: string | null; title: string; link: string }>`
  - 선점: `updateMany({ where: { id, status: "PENDING" } 또는 { status: "APPROVING", claimedAt < now-120s }, data: { status: "APPROVING", claimedAt: now } })` 가 0건이면 409 "이미 처리 중이거나 처리된 후보입니다." 필수 누락이면 PENDING 으로 되돌리고 400 `누락: …`.
  - 유형별 등록: REQUIREMENT→`createCustomerRequirement`, FIELD_ISSUE→`createFieldIssue`(registeredDate=오늘), DISCUSSION→`createDiscussionItem`(reporterId=user.id), TASK→`createTask`(creatorId=user.id, `assigneeName` 을 프로젝트 멤버 이름과 정확히 같을 때만 assigneeId 로), NONE 은 `approveCandidate` 대상이 아니다 — 화면의 [확인] 이 `editCandidate` 로 DISCARDED(discardReason "NONE") 처리한다.
  - 성공 → APPROVED, entity*, decided*. 실패 → PENDING 으로 되돌리고 오류 전달.
  - link: 요구사항 `/dashboard/customer-requirements`, 이슈 `/dashboard/field-issues`, 협의 `/dashboard/discussion-items`, TASK `/dashboard/kanban`. entityCode: TASK 는 null(화면은 제목 표시).
- `approveRun(runId, user): Promise<{ approved: ApproveResult[]; skipped: { candidateId: string; reason: string }[] }>` — 그 실행의 PENDING 후보 중 NONE 제외, 하나씩 `approveCandidate`. 다른 실행 후보는 건드리지 않는다.
- `editCandidate(candidateId, patch)`: PENDING 만. type 바꾸면 새 유형의 허용 필드만 남긴다.

- [ ] **Step 1: 실패 테스트** `approve.test.ts`(prisma 트랜잭션 · 서비스 모킹): (a) 같은 후보에 `approveCandidate` 두 번 동시 호출 → 서비스 1회, 하나는 409, (b) 필수 누락 → 400 이고 상태 PENDING 유지, (c) 서비스 실패 → PENDING 복귀, (d) `approveRun` 이 다른 실행의 PENDING 후보를 건드리지 않는다, (e) TASK assigneeName "홍길동" 이 멤버에 없으면 assigneeId 없이 등록. `customerRequirementService.test.ts`: 마지막 sequence 7 → code "RQIT_00008".
- [ ] **Step 2:** `npx vitest run src/lib/whiteboard src/lib/services` → FAIL.
- [ ] **Step 3:** 구현 + 요구사항 POST 라우트가 새 서비스를 쓰게 바꾼다(응답 형태 유지).
- [ ] **Step 4:** `npx vitest run` 전체 → PASS.
- [ ] **Step 5:** Commit `feat: 화이트보드 후보 승인 등록을 더한다`.

### Task 6: 등록 항목에서 근거 보기

**Files:**
- Create: `src/app/api/whiteboard/evidence/route.ts` (GET `?projectId&entityType&entityId` → 근거 조각 요약 목록)
- Create: `src/components/whiteboard/WhiteboardEvidence.tsx`(+`.test.tsx`) — 근거가 없으면 아무것도 그리지 않는다. 조각 칩을 누르면 `/dashboard/whiteboard?piece=<id>` 로 이동.
- Modify: `src/app/dashboard/customer-requirements/components/CustomerRequirementModal.tsx`, `src/app/dashboard/field-issues/components/FieldIssueModal.tsx`, `src/app/dashboard/discussion-items/components/DiscussionItemModal.tsx`, `src/app/dashboard/kanban/components/KanbanBoard.tsx`(TASK 수정 창) — 수정 모드일 때 `<WhiteboardEvidence entityType=… entityId=… projectId=… />`.

- [ ] **Step 1: 실패 테스트** — 근거 2건 응답이면 칩 2개와 "화이트보드 근거" 제목, 0건이면 빈 렌더.
- [ ] **Step 2:** FAIL 확인 → **Step 3:** 구현 → **Step 4:** `npx vitest run src/components/whiteboard src/app/api` PASS.
- [ ] **Step 5:** Commit `feat: 등록 항목에서 화이트보드 근거를 보여 준다`.

### Task 7: 화이트보드 화면

**Files:**
- Modify: `src/lib/api.ts` (`api.whiteboard`: pieces.list/create/update/remove/fileUrl, runs.list/start/approveAll, candidates.update/approve)
- Create: `src/hooks/useWhiteboard.ts` (usePieces, useRuns — RUNNING 실행이 있으면 3초 간격 refetch, 뮤테이션 성공 시 두 쿼리 무효화)
- Create: `src/app/dashboard/whiteboard/page.tsx`(조합만), `components/index.ts`, `PieceInput.tsx`(붙여넣기: clipboard 에 파일 있으면 파일 조각, 글이면 입력칸에 채움; 끌어놓기; [넣기]), `PieceCard.tsx`, `PieceBoard.tsx`(필터: 상태 · 내가 넣은 것만 · 검색 · 보관 보기, 선택, [선택한 N개 AI 분류]), `CandidatePanel.tsx`(실행 묶음: 머리줄 "이름 · MM/DD HH:mm 분류 · 조각 n개", 접기, "내가 돌린 분류만", 묶음별 [전체 승인]), `CandidateCard.tsx`(유형 칩, 근거 칩 → 왼쪽 조각 강조, 비슷한 항목, "그림은 읽지 못함", [승인]/[고치기]/[버림], NONE 은 [확인]), `CandidateEditModal.tsx`(유형 선택 + `FIELD_SPECS` 대로 필드; 협의요청 선택지 2개 이상 편집), `types.ts`
- 위쪽 `StatStrip`: 미분류 · 후보 · 등록됨 조각 수.
- Test: `PieceInput.test.tsx`, `CandidatePanel.test.tsx`

- [ ] **Step 1: 실패 테스트** — `PieceInput`: 그림 파일이 든 paste 이벤트 → `onAddFile` 1회 호출; 글 paste → 입력칸에 글. `CandidatePanel`: 실행 2묶음일 때 첫 묶음 [전체 승인] 클릭 → `onApproveAll(run1.id)` 만 호출; 승인 버튼은 `missingFields` 가 있으면 비활성 + 누락 이름 툴팁.
- [ ] **Step 2:** FAIL → **Step 3:** 구현 (A안 좌우 `grid-cols-2`, 좁은 화면은 세로로) → **Step 4:** `npx vitest run src/app/dashboard/whiteboard` · `npx tsc --noEmit` PASS.
- [ ] **Step 5:** Commit `feat: 화이트보드 화면을 더한다`.

### Task 8: 실제 화면 확인

- [ ] **Step 1:** `npx next dev -p 3005`(로컬 DB) 를 timeout 으로 띄우고 Aside 로 `/dashboard/whiteboard` 를 연다.
- [ ] **Step 2:** 글 조각(메신저 대화), 그림 조각(캡처 붙여넣기), 문서 조각(docx) 을 넣는다 → 카드 3개, 상태 미분류.
- [ ] **Step 3:** 셋을 골라 AI 분류 → 실행 묶음 생김, 후보마다 근거 칩. 같은 조각으로 다시 분류 → 옛 PENDING 후보 사라짐(대체됨).
- [ ] **Step 4:** 이슈 후보 승인 → 이슈사항관리에 IS 번호로 생기고, 조각에 "등록됨 IS00xx", 이슈 수정 창에 "화이트보드 근거" 칩. 근거 조각 삭제 버튼 없음 확인.
- [ ] **Step 5:** `npx tsc --noEmit` · `npx vitest run` 전체 PASS. 서버 종료, 탭 닫기. 확인 못 한 항목은 보고에 적는다.
- [ ] **Step 6 (배포 지시가 있을 때만):** 운영 DB 에 `20261211120000_whiteboard` 를 먼저 적용한 뒤 push → `gh run watch` → 운영 화면 확인.

-- 화이트보드 (원재료 조각 → AI 분류 → 승인 등록)
-- 설계: docs/specs/2026-12-11-whiteboard-design.md
-- 배포 전에 운영 DB 에 먼저 적용한다 (배포 스크립트는 DB 구조를 바꾸지 않는다)

-- CreateTable
CREATE TABLE "whiteboard_pieces" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT,
    "text" TEXT,
    "storageKey" TEXT,
    "fileName" TEXT,
    "mimeType" TEXT,
    "size" INTEGER,
    "segments" JSONB NOT NULL DEFAULT '[]',
    "createdById" TEXT NOT NULL,
    "createdByName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "archivedAt" TIMESTAMP(3),
    "projectId" TEXT NOT NULL,

    CONSTRAINT "whiteboard_pieces_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "whiteboard_runs" (
    "id" TEXT NOT NULL,
    "pieceIds" TEXT[],
    "status" TEXT NOT NULL DEFAULT 'RUNNING',
    "model" TEXT,
    "error" TEXT,
    "notes" JSONB NOT NULL DEFAULT '[]',
    "requestedById" TEXT NOT NULL,
    "requestedByName" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "projectId" TEXT NOT NULL,

    CONSTRAINT "whiteboard_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "whiteboard_candidates" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "fields" JSONB NOT NULL,
    "reason" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "discardReason" TEXT,
    "imageUnread" BOOLEAN NOT NULL DEFAULT false,
    "similar" JSONB NOT NULL DEFAULT '[]',
    "entityType" TEXT,
    "entityId" TEXT,
    "entityCode" TEXT,
    "claimedAt" TIMESTAMP(3),
    "decidedById" TEXT,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "projectId" TEXT NOT NULL,
    "runId" TEXT NOT NULL,

    CONSTRAINT "whiteboard_candidates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "whiteboard_evidence" (
    "id" TEXT NOT NULL,
    "quote" TEXT,
    "candidateId" TEXT NOT NULL,
    "pieceId" TEXT NOT NULL,

    CONSTRAINT "whiteboard_evidence_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "whiteboard_pieces_projectId_archivedAt_idx" ON "whiteboard_pieces"("projectId", "archivedAt");

-- CreateIndex
CREATE INDEX "whiteboard_runs_projectId_startedAt_idx" ON "whiteboard_runs"("projectId", "startedAt");

-- CreateIndex
CREATE INDEX "whiteboard_candidates_projectId_status_idx" ON "whiteboard_candidates"("projectId", "status");

-- CreateIndex
CREATE INDEX "whiteboard_candidates_entityType_entityId_idx" ON "whiteboard_candidates"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "whiteboard_candidates_runId_idx" ON "whiteboard_candidates"("runId");

-- CreateIndex
CREATE INDEX "whiteboard_evidence_pieceId_idx" ON "whiteboard_evidence"("pieceId");

-- CreateIndex
CREATE UNIQUE INDEX "whiteboard_evidence_candidateId_pieceId_key" ON "whiteboard_evidence"("candidateId", "pieceId");

-- AddForeignKey
ALTER TABLE "whiteboard_pieces" ADD CONSTRAINT "whiteboard_pieces_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "whiteboard_runs" ADD CONSTRAINT "whiteboard_runs_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "whiteboard_candidates" ADD CONSTRAINT "whiteboard_candidates_runId_fkey" FOREIGN KEY ("runId") REFERENCES "whiteboard_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "whiteboard_evidence" ADD CONSTRAINT "whiteboard_evidence_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "whiteboard_candidates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
-- 근거가 남은 조각은 못 지운다. 검사를 커밋 때로 미뤄서(DEFERRABLE) 프로젝트 삭제처럼 근거와 조각이 함께 지워지는 연쇄 삭제는 통과시킨다.
-- (RESTRICT · 즉시 NO ACTION 은 연쇄 삭제 순서 때문에 프로젝트 삭제를 막았다)
ALTER TABLE "whiteboard_evidence" ADD CONSTRAINT "whiteboard_evidence_pieceId_fkey" FOREIGN KEY ("pieceId") REFERENCES "whiteboard_pieces"("id") ON DELETE NO ACTION ON UPDATE CASCADE DEFERRABLE INITIALLY DEFERRED;

-- 메뉴 배치 · 권한 (협의요청관리 다음)
INSERT INTO "menu_category_items" ("menuCode","categoryCode","sortOrder","updatedAt") VALUES ('WHITEBOARD','__ROOT__',(SELECT COALESCE((SELECT "sortOrder" FROM "menu_category_items" WHERE "menuCode"='DISCUSSION'),130) + 5),CURRENT_TIMESTAMP) ON CONFLICT ("menuCode") DO NOTHING;
INSERT INTO "role_menu_permissions" ("role","menuCode") VALUES ('USER','WHITEBOARD') ON CONFLICT DO NOTHING;
INSERT INTO "role_menu_permissions" ("role","menuCode") VALUES ('GUEST','WHITEBOARD') ON CONFLICT DO NOTHING;

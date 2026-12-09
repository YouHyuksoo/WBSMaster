-- 고객 진행보고 (docs/specs/2026-12-09-progress-status-design.md)
-- AlterTable
ALTER TABLE "issues" ADD COLUMN     "areaId" TEXT,
ADD COLUMN     "blockedWbsIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "chosenKey" TEXT,
ADD COLUMN     "decisionDueDate" TIMESTAMP(3),
ADD COLUMN     "impact" TEXT,
ADD COLUMN     "needsCustomerDecision" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "recommendedKey" TEXT,
ADD COLUMN     "solutions" JSONB;

-- AlterTable
ALTER TABLE "weekly_report_items" ADD COLUMN     "effortDays" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "discussion_items" ADD COLUMN     "areaId" TEXT,
ADD COLUMN     "meetingMinuteId" TEXT,
ADD COLUMN     "participants" TEXT,
ADD COLUMN     "reason" TEXT,
ADD COLUMN     "relatedWbsIds" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "progress_report_settings" (
    "id" TEXT NOT NULL,
    "title" TEXT,
    "logoPath" TEXT,
    "phaseMap" JSONB,
    "milestoneInclude" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "milestoneExclude" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "projectId" TEXT NOT NULL,

    CONSTRAINT "progress_report_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "progress_sprints" (
    "id" TEXT NOT NULL,
    "wbsId" TEXT NOT NULL,
    "deadline" TIMESTAMP(3) NOT NULL,
    "stages" JSONB,
    "order" INTEGER NOT NULL DEFAULT 0,
    "projectId" TEXT NOT NULL,

    CONSTRAINT "progress_sprints_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "progress_areas" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "parentId" TEXT,
    "projectId" TEXT NOT NULL,

    CONSTRAINT "progress_areas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "progress_wbs_areas" (
    "id" TEXT NOT NULL,
    "wbsId" TEXT NOT NULL,
    "areaId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,

    CONSTRAINT "progress_wbs_areas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "progress_baselines" (
    "id" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "items" JSONB NOT NULL,
    "diff" JSONB,
    "reason" TEXT,
    "decidedAt" TIMESTAMP(3),
    "meetingMinuteId" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "projectId" TEXT NOT NULL,

    CONSTRAINT "progress_baselines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "progress_report_snapshots" (
    "id" TEXT NOT NULL,
    "weekNumber" INTEGER NOT NULL,
    "model" JSONB NOT NULL,
    "baselineVersion" INTEGER,
    "confirmedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmedById" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,

    CONSTRAINT "progress_report_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "progress_manual_actuals" (
    "id" TEXT NOT NULL,
    "weekNumber" INTEGER NOT NULL,
    "cumulativeActual" DOUBLE PRECISION NOT NULL,
    "enteredById" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "projectId" TEXT NOT NULL,

    CONSTRAINT "progress_manual_actuals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wbs_progress_logs" (
    "id" TEXT NOT NULL,
    "wbsId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "reportId" TEXT,
    "beforeProgress" INTEGER NOT NULL,
    "afterProgress" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "wbs_progress_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "progress_report_settings_projectId_key" ON "progress_report_settings"("projectId");

-- CreateIndex
CREATE INDEX "progress_sprints_projectId_idx" ON "progress_sprints"("projectId");

-- CreateIndex
CREATE INDEX "progress_areas_projectId_idx" ON "progress_areas"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "progress_wbs_areas_wbsId_key" ON "progress_wbs_areas"("wbsId");

-- CreateIndex
CREATE INDEX "progress_wbs_areas_projectId_idx" ON "progress_wbs_areas"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "progress_baselines_projectId_version_key" ON "progress_baselines"("projectId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "progress_report_snapshots_projectId_weekNumber_key" ON "progress_report_snapshots"("projectId", "weekNumber");

-- CreateIndex
CREATE UNIQUE INDEX "progress_manual_actuals_projectId_weekNumber_key" ON "progress_manual_actuals"("projectId", "weekNumber");

-- CreateIndex
CREATE INDEX "wbs_progress_logs_wbsId_idx" ON "wbs_progress_logs"("wbsId");

-- AddForeignKey
ALTER TABLE "issues" ADD CONSTRAINT "issues_areaId_fkey" FOREIGN KEY ("areaId") REFERENCES "progress_areas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "discussion_items" ADD CONSTRAINT "discussion_items_areaId_fkey" FOREIGN KEY ("areaId") REFERENCES "progress_areas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "progress_report_settings" ADD CONSTRAINT "progress_report_settings_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "progress_sprints" ADD CONSTRAINT "progress_sprints_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "progress_areas" ADD CONSTRAINT "progress_areas_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "progress_areas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "progress_areas" ADD CONSTRAINT "progress_areas_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "progress_wbs_areas" ADD CONSTRAINT "progress_wbs_areas_areaId_fkey" FOREIGN KEY ("areaId") REFERENCES "progress_areas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "progress_wbs_areas" ADD CONSTRAINT "progress_wbs_areas_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "progress_baselines" ADD CONSTRAINT "progress_baselines_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "progress_report_snapshots" ADD CONSTRAINT "progress_report_snapshots_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "progress_manual_actuals" ADD CONSTRAINT "progress_manual_actuals_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

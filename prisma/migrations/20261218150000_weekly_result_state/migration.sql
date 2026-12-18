/**
 * @file prisma/migrations/20261218150000_weekly_result_state/migration.sql
 * @description 전주 계획 식별자와 실적 상태를 저장한다.
 * 초보자 가이드:
 * 1. 기존 행은 그대로 두고 조회 시 완료 여부와 진척률로 상태를 판단한다.
 */
ALTER TABLE "weekly_report_items"
  ADD COLUMN "sourcePlanId" TEXT,
  ADD COLUMN "resultState" TEXT;
CREATE UNIQUE INDEX "weekly_report_items_reportId_sourcePlanId_key"
  ON "weekly_report_items" ("reportId", "sourcePlanId");

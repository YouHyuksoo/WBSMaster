/**
 * @file src/app/dashboard/weekly-report/progress/settings/ProgressSettingsTab.tsx
 * @description
 * 진행보고 설정 탭 — 보고서에 들어가는 값 중 다른 화면에 출처가 없는 것을 넣는 곳 (설계 4.6).
 *
 * 초보자 가이드:
 * 1. ?panel=키 로 들어오면 그 패널로 스크롤하고 테두리로 강조한다 (채울 것 바로가기)
 * 2. PM 만 바꿀 수 있다. 다른 멤버는 보기만 (입력이 막힌다)
 */

"use client";

import { useEffect } from "react";
import { useProgressSettings } from "@/hooks/useProgressReport";
import type { ProgressRole } from "@/lib/progress-report/api-types";
import { AreaPanel } from "./AreaPanel";
import { LogoPanel, TitlePanel } from "./BasicPanels";
import { BaselinePanel, ManualPanel } from "./BaselinePanels";
import { MilestonePanel, PhasePanel, SprintPanel } from "./PlanPanels";

export function ProgressSettingsTab({ projectId, role, panel, currentWeek }: { projectId: string; role: ProgressRole; panel: string | null; currentWeek: number | null }) {
  const { data: settings, error, isLoading } = useProgressSettings(projectId);
  useEffect(() => {
    if (!panel || !settings) return;
    document.getElementById(`panel-${panel}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [panel, settings]);
  if (error) return <p className="rounded-lg bg-error/10 p-4 text-sm text-error">{error instanceof Error ? error.message : "설정을 불러오지 못했습니다."}</p>;
  if (isLoading || !settings) return <p className="text-sm text-text-secondary">불러오는 중...</p>;
  const p = { projectId, settings };
  return (
    <div className="space-y-4">
      {role !== "PM" && <p className="rounded-lg bg-warning/10 p-3 text-sm text-warning">진행보고 설정은 PM(프로젝트 소유자 · 관리자)만 바꿀 수 있습니다.</p>}
      <fieldset disabled={role !== "PM"} className="grid gap-4 xl:grid-cols-2 items-start">
        <div className="space-y-4">
          <TitlePanel {...p} active={panel === "title"} />
          <LogoPanel {...p} active={panel === "logo"} />
          <BaselinePanel projectId={projectId} active={panel === "baseline"} />
          <ManualPanel projectId={projectId} currentWeek={currentWeek} active={panel === "manual"} />
          <MilestonePanel {...p} active={panel === "milestone"} />
        </div>
        <div className="space-y-4">
          <PhasePanel {...p} active={panel === "phase"} />
          <SprintPanel {...p} active={panel === "sprint"} />
          <AreaPanel {...p} active={panel === "area"} />
        </div>
      </fieldset>
    </div>
  );
}

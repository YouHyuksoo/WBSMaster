/**
 * @file src/lib/progress-report/record-fields.ts
 * @description
 * 이슈 · 협의의 고객 진행보고 칸(설계 4.4)을 요청 본문에서 읽고 검사해 Prisma update 데이터로 만든다 (서버 전용).
 *
 * 초보자 가이드:
 * 1. 본문에 있는 키만 바꾼다 (없는 키는 그대로)
 * 2. 영역 · WBS · 회의록 id 는 같은 프로젝트 것만 받는다 (다른 프로젝트 id 는 400)
 * 3. 해결책은 parseSolutions 로 정리, 권장안 · 결정 기한 규칙은 validateIssueProgress
 */

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { parseSolutions, validateIssueProgress } from "./solutions";

type Body = Record<string, unknown>;
type Result<T> = { data: T; error: null } | { data: null; error: string };

const has = (b: Body, k: string) => Object.prototype.hasOwnProperty.call(b, k);
const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const ids = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && !!x))] : []);
const date = (v: unknown) => (typeof v === "string" && v ? new Date(v) : null);

async function checkArea(projectId: string, areaId: unknown): Promise<string | null | false> {
  if (areaId === null || areaId === "") return null;
  if (typeof areaId !== "string") return false;
  const a = await prisma.progressArea.findFirst({ where: { id: areaId, projectId }, select: { id: true } });
  return a ? a.id : false;
}

async function checkWbs(projectId: string, list: string[]): Promise<boolean> {
  if (!list.length) return true;
  return (await prisma.wbsItem.count({ where: { id: { in: list }, projectId } })) === list.length;
}

async function checkMinute(projectId: string, id: unknown): Promise<string | null | false> {
  if (id === null || id === "" || id === undefined) return null;
  if (typeof id !== "string") return false;
  return (await prisma.meetingMinute.findFirst({ where: { id, projectId }, select: { id: true } })) ? id : false;
}

/** 이슈 진행보고 칸 */
export async function prepareIssueProgress(projectId: string, body: Body, current?: { solutions: unknown; recommendedKey: string | null; needsCustomerDecision: boolean; decisionDueDate: Date | null }): Promise<Result<Prisma.IssueUncheckedUpdateInput>> {
  const data: Record<string, unknown> = {};
  if (has(body, "areaId")) { const a = await checkArea(projectId, body.areaId); if (a === false) return { data: null, error: "이 프로젝트의 문제 영역이 아닙니다." }; data.areaId = a; }
  if (has(body, "impact")) data.impact = text(body.impact);
  if (has(body, "blockedWbsIds")) { const l = ids(body.blockedWbsIds); if (!(await checkWbs(projectId, l))) return { data: null, error: "이 프로젝트의 WBS 작업이 아닙니다." }; data.blockedWbsIds = l; }
  if (has(body, "solutions")) data.solutions = parseSolutions(body.solutions);
  if (has(body, "recommendedKey")) data.recommendedKey = text(body.recommendedKey);
  if (has(body, "needsCustomerDecision")) data.needsCustomerDecision = body.needsCustomerDecision === true;
  if (has(body, "decisionDueDate")) data.decisionDueDate = date(body.decisionDueDate);
  if (has(body, "chosenKey")) data.chosenKey = text(body.chosenKey);
  if (!Object.keys(data).length) return { data: {}, error: null };
  const merged = {
    solutions: (data.solutions as ReturnType<typeof parseSolutions>) ?? parseSolutions(current?.solutions),
    recommendedKey: has(data, "recommendedKey") ? (data.recommendedKey as string | null) : current?.recommendedKey ?? null,
    needsCustomerDecision: has(data, "needsCustomerDecision") ? (data.needsCustomerDecision as boolean) : current?.needsCustomerDecision ?? false,
    decisionDueDate: has(data, "decisionDueDate") ? (data.decisionDueDate ? "y" : null) : current?.decisionDueDate ? "y" : null,
  };
  const err = validateIssueProgress(merged);
  return err ? { data: null, error: err } : { data: data as Prisma.IssueUncheckedUpdateInput, error: null };
}

/** 협의 진행보고 칸 */
export async function prepareDiscussionProgress(projectId: string, body: Body): Promise<Result<Prisma.DiscussionItemUncheckedUpdateInput>> {
  const data: Record<string, unknown> = {};
  if (has(body, "areaId")) { const a = await checkArea(projectId, body.areaId); if (a === false) return { data: null, error: "이 프로젝트의 문제 영역이 아닙니다." }; data.areaId = a; }
  if (has(body, "reason")) data.reason = text(body.reason);
  if (has(body, "participants")) data.participants = text(body.participants);
  if (has(body, "meetingMinuteId")) { const m = await checkMinute(projectId, body.meetingMinuteId); if (m === false) return { data: null, error: "이 프로젝트의 회의록이 아닙니다." }; data.meetingMinuteId = m; }
  if (has(body, "relatedWbsIds")) { const l = ids(body.relatedWbsIds); if (!(await checkWbs(projectId, l))) return { data: null, error: "이 프로젝트의 WBS 작업이 아닙니다." }; data.relatedWbsIds = l; }
  return { data: data as Prisma.DiscussionItemUncheckedUpdateInput, error: null };
}

/**
 * @file src/lib/whiteboard/similar.ts
 * @description 분류 후보와 비슷한 기존 항목(같은 프로젝트)을 찾습니다. 표시만 하고 등록을 막지 않습니다.
 * 초보자 가이드: 공백 · 대소문자를 없앤 제목이 서로 포함되면 비슷한 것으로 보고 최대 3건을 돌려준다.
 */
import { prisma } from "@/lib/prisma";
import type { CandidateType } from "./candidate-schema";

export interface SimilarItem { type: CandidateType; id: string; code: string | null; title: string }

export const normalizeTitle = (s: string) => s.toLowerCase().replace(/[\s\p{P}]/gu, "");

export function isSimilar(a: string, b: string): boolean {
  const x = normalizeTitle(a);
  const y = normalizeTitle(b);
  if (x.length < 2 || y.length < 2) return false;
  return x.includes(y) || y.includes(x);
}

async function titlesOf(projectId: string, type: CandidateType): Promise<SimilarItem[]> {
  switch (type) {
    case "REQUIREMENT":
      return (await prisma.customerRequirement.findMany({ where: { projectId }, select: { id: true, code: true, functionName: true } }))
        .map((r) => ({ type, id: r.id, code: r.code, title: r.functionName }));
    case "FIELD_ISSUE":
      return (await prisma.fieldIssue.findMany({ where: { projectId }, select: { id: true, code: true, title: true } }))
        .map((r) => ({ type, id: r.id, code: r.code, title: r.title }));
    case "DISCUSSION":
      return (await prisma.discussionItem.findMany({ where: { projectId }, select: { id: true, code: true, title: true } }))
        .map((r) => ({ type, id: r.id, code: r.code, title: r.title }));
    case "TASK":
      return (await prisma.task.findMany({ where: { projectId }, select: { id: true, title: true } }))
        .map((r) => ({ type, id: r.id, code: null, title: r.title }));
    case "MEETING_MINUTE":
      return (await prisma.meetingMinute.findMany({ where: { projectId }, select: { id: true, code: true, title: true } }))
        .map((r) => ({ type, id: r.id, code: r.code, title: r.title }));
    default:
      return [];
  }
}

export async function findSimilar(projectId: string, type: CandidateType, title: string): Promise<SimilarItem[]> {
  if (type === "NONE") return [];
  return (await titlesOf(projectId, type)).filter((r) => isSimilar(r.title, title)).slice(0, 3);
}

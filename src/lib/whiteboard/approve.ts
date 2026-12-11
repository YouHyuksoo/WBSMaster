/**
 * @file src/lib/whiteboard/approve.ts
 * @description 화이트보드 후보 고치기 · 버림 · 승인 등록 · 실행 묶음 전체 승인입니다.
 * 초보자 가이드:
 * - approveCandidate: 후보를 APPROVING 으로 "선점"한 요청만 등록한다 (동시 승인 · 두 번 클릭에도 한 건).
 *   2분 넘게 APPROVING 으로 남은 후보(멈춤)는 다시 승인하거나 버릴 수 있다 (등록 도중 서버가 꺼진 경우).
 *   필수 누락 · 등록 실패면 PENDING 으로 되돌린다. 항목은 만들어졌는데 완료 표시만 실패하면 되돌리지 않는다
 *   (되돌리면 다시 승인할 때 같은 항목이 두 건 생긴다). 완료 표시 · 되돌리기는 내 선점(claimedAt)일 때만 한다.
 * - 등록은 각 화면과 같은 서비스(번호 부여 · 알림)를 쓴다: 요구사항 · 이슈사항 · 협의요청 · TASK · 회의록.
 * - approveRun: 그 실행 묶음의 PENDING 후보만 (기타 제외). 다른 실행의 후보는 건드리지 않는다.
 * - editCandidate: PENDING 만 고칠 수 있다. 유형을 바꾸면 새 유형의 허용 필드만 남긴다.
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { createFieldIssue } from "@/lib/services/fieldIssueService";
import { createTask } from "@/lib/services/taskService";
import { createDiscussionItem } from "@/lib/services/discussionItemService";
import { createCustomerRequirement } from "@/lib/services/customerRequirementService";
import { createMeetingMinute } from "@/lib/services/meetingMinuteService";
import { WhiteboardError } from "./errors";
import { CANDIDATE_TYPES, FIELD_LABELS, PRIORITIES, missingFields, pickFields, type CandidateType } from "./candidate-schema";

export interface Approver { id: string; name?: string | null }
export interface ApproveResult { candidateId: string; entityType: CandidateType; entityId: string; entityCode: string | null; title: string; link: string }

export const ENTITY_LINKS: Record<Exclude<CandidateType, "NONE">, string> = {
  REQUIREMENT: "/dashboard/customer-requirements",
  FIELD_ISSUE: "/dashboard/field-issues",
  DISCUSSION: "/dashboard/discussion-items",
  TASK: "/dashboard/kanban",
  MEETING_MINUTE: "/dashboard/meeting-minutes",
};

const CLAIM_TIMEOUT_MS = 2 * 60 * 1000;
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
const date = (v: unknown) => {
  const s = str(v);
  return s && /^\d{4}-\d{2}-\d{2}/.test(s) && !Number.isNaN(new Date(s).getTime()) ? s.slice(0, 10) : undefined;
};
const priority = (v: unknown) => (PRIORITIES.includes(v as (typeof PRIORITIES)[number]) ? (v as string) : undefined);

type Registered = { id: string; code: string | null; title: string };

async function register(type: CandidateType, projectId: string, f: Record<string, unknown>, user: Approver): Promise<Registered> {
  const fail = (r: { error?: string; status?: number }) => { throw new WhiteboardError(r.error ?? "등록에 실패했습니다.", r.status ?? 400); };
  switch (type) {
    case "REQUIREMENT": {
      const r = await createCustomerRequirement({ projectId, functionName: str(f.functionName)!, content: str(f.content)!, category: str(f.category), requester: str(f.requester), requestDate: date(f.requestDate), toBeCode: str(f.toBeCode) });
      if (!r.success) return fail(r);
      return { id: r.data.id, code: r.data.code, title: r.data.functionName };
    }
    case "FIELD_ISSUE": {
      const r = await createFieldIssue({ projectId, title: str(f.title)!, description: str(f.description), category: str(f.category), issuer: str(f.issuer), assignee: str(f.assignee), targetDate: date(f.targetDate), requirementCode: str(f.requirementCode), registeredDate: new Date().toISOString().slice(0, 10) });
      if (!r.success) return fail(r);
      return { id: r.data.id, code: r.data.code, title: r.data.title };
    }
    case "DISCUSSION": {
      const options = (f.options as { label?: unknown; description?: unknown }[]).filter((o) => str(o?.label)).map((o) => ({ label: str(o.label)!, description: str(o.description) ?? "" }));
      const r = await createDiscussionItem({ projectId, title: str(f.title)!, description: str(f.description), stage: String(f.stage), priority: priority(f.priority), options, requesterName: str(f.requesterName), reporterId: user.id, dueDate: date(f.dueDate) });
      if (!r.success) return fail(r);
      return { id: r.data.id, code: r.data.code, title: r.data.title };
    }
    case "TASK": {
      const name = str(f.assigneeName);
      const members = name ? await prisma.teamMember.findMany({ where: { projectId }, select: { userId: true, user: { select: { name: true } } } }) : [];
      const assigneeId = members.find((m) => m.user.name === name)?.userId;
      const r = await createTask({ title: str(f.title)!, description: str(f.description), projectId, creatorId: user.id, creatorName: user.name ?? undefined, ...(assigneeId ? { assigneeId } : {}), priority: priority(f.priority), startDate: date(f.startDate), dueDate: date(f.dueDate) });
      if (!r.success || !r.task) return fail({ error: r.error });
      return { id: r.task.id, code: null, title: r.task.title };
    }
    case "MEETING_MINUTE": {
      const items = (Array.isArray(f.items) ? f.items : []).map((i) => i as Record<string, unknown>)
        .filter((i) => str(i?.content)).map((i) => ({ content: str(i.content), assignee: str(i.assignee) ?? null, dueDate: str(i.dueDate) ?? null }));
      const r = await createMeetingMinute(projectId, {
        title: str(f.title), meetingDate: date(f.meetingDate), startTime: str(f.startTime), endTime: str(f.endTime),
        location: str(f.location), author: str(f.author) ?? user.name ?? undefined, attendees: str(f.attendees), remarks: str(f.remarks), items,
      });
      if (!r.success) return fail(r);
      return { id: r.data.id, code: r.data.code, title: r.data.title };
    }
    default:
      throw new WhiteboardError("기타 후보는 등록하지 않습니다.");
  }
}

/** 2분 넘게 APPROVING 으로 남은 후보 (등록 도중 멈춤) */
export const isStalled = (c: { status: string; claimedAt: Date | null }, now = Date.now()) =>
  c.status === "APPROVING" && !!c.claimedAt && now - c.claimedAt.getTime() > CLAIM_TIMEOUT_MS;
const openOrStalled = (now: Date): Prisma.WhiteboardCandidateWhereInput[] => [
  { status: "PENDING" },
  { status: "APPROVING", claimedAt: { lt: new Date(now.getTime() - CLAIM_TIMEOUT_MS) } },
];

export async function approveCandidate(candidateId: string, user: Approver): Promise<ApproveResult> {
  const now = new Date();
  const claimed = await prisma.whiteboardCandidate.updateMany({
    where: { id: candidateId, OR: openOrStalled(now) },
    data: { status: "APPROVING", claimedAt: now },
  });
  if (claimed.count === 0) throw new WhiteboardError("이미 처리 중이거나 처리된 후보입니다. 목록을 새로 고쳐 주세요.", 409);
  const c = await prisma.whiteboardCandidate.findUniqueOrThrow({ where: { id: candidateId } });
  const mine = { id: candidateId, status: "APPROVING", claimedAt: now };
  const release = () => prisma.whiteboardCandidate.updateMany({ where: mine, data: { status: "PENDING", claimedAt: null } });
  let entity: Registered | null = null;
  const type = c.type as CandidateType;
  const fields = (c.fields ?? {}) as Record<string, unknown>;
  try {
    if (type === "NONE") throw new WhiteboardError("기타 후보는 등록하지 않습니다. [확인]으로 정리하세요.");
    const missing = missingFields(type, fields);
    if (missing.length) throw new WhiteboardError(`누락: ${missing.map((k) => FIELD_LABELS[k] ?? k).join(", ")}`);
    entity = await register(type, c.projectId, fields, user);
    const done = await prisma.whiteboardCandidate.updateMany({
      where: mine,
      data: { status: "APPROVED", entityType: type, entityId: entity.id, entityCode: entity.code, decidedById: user.id, decidedAt: new Date(), claimedAt: null },
    });
    if (done.count === 0) throw new Error("선점이 풀려 완료 표시를 하지 못함");
    return { candidateId, entityType: type, entityId: entity.id, entityCode: entity.code, title: entity.title, link: ENTITY_LINKS[type] };
  } catch (e) {
    if (!entity) {
      await release();
      throw e;
    }
    console.error("화이트보드 승인: 항목은 만들었지만 완료 표시 실패", candidateId, entity.id, e);
    throw new WhiteboardError(`${entity.code ?? entity.title} 은(는) 등록됐지만 후보 완료 표시에 실패했습니다. 다시 승인하지 말고 등록 화면에서 확인한 뒤 이 후보는 버려 주세요.`, 500);
  }
}

export async function approveRun(runId: string, user: Approver) {
  const cands = await prisma.whiteboardCandidate.findMany({ where: { runId, status: "PENDING", type: { not: "NONE" } }, orderBy: { createdAt: "asc" }, select: { id: true, type: true } });
  const approved: ApproveResult[] = [];
  const skipped: { candidateId: string; reason: string }[] = [];
  for (const c of cands) {
    try {
      approved.push(await approveCandidate(c.id, user));
    } catch (e) {
      if (!(e instanceof WhiteboardError)) throw e;
      skipped.push({ candidateId: c.id, reason: e.message });
    }
  }
  return { approved, skipped };
}

export async function getCandidateRow(id: string) {
  const row = await prisma.whiteboardCandidate.findUnique({ where: { id } });
  if (!row) throw new WhiteboardError("후보를 찾을 수 없습니다.", 404);
  return row;
}

export async function editCandidate(id: string, patch: { type?: string; title?: string; fields?: Record<string, unknown> }) {
  const c = await getCandidateRow(id);
  if (c.status !== "PENDING") throw new WhiteboardError("처리 안 된 후보만 고칠 수 있습니다.", 409);
  const type = (patch.type ?? c.type) as CandidateType;
  if (!CANDIDATE_TYPES.includes(type)) throw new WhiteboardError("모르는 유형입니다.");
  const fields = pickFields(type, { ...((c.fields ?? {}) as Record<string, unknown>), ...(patch.fields ?? {}) });
  if (patch.title !== undefined && typeof patch.title !== "string") throw new WhiteboardError("제목은 글이어야 합니다.");
  if (patch.fields !== undefined && (typeof patch.fields !== "object" || patch.fields === null || Array.isArray(patch.fields))) throw new WhiteboardError("필드 형식이 맞지 않습니다.");
  const title = patch.title?.trim() || c.title;
  const updated = await prisma.whiteboardCandidate.updateMany({
    where: { id, status: "PENDING" },
    data: { type, title: title.slice(0, 200), fields: fields as Prisma.InputJsonValue },
  });
  if (updated.count === 0) throw new WhiteboardError("그사이 처리된 후보입니다. 목록을 새로 고쳐 주세요.", 409);
}

/** 버림(USER) 또는 기타 확인(NONE) */
export async function discardCandidate(id: string, user: Approver, reason: "USER" | "NONE") {
  const updated = await prisma.whiteboardCandidate.updateMany({
    where: { id, OR: openOrStalled(new Date()) },
    data: { status: "DISCARDED", discardReason: reason, decidedById: user.id, decidedAt: new Date() },
  });
  if (updated.count === 0) throw new WhiteboardError("처리 안 된 후보만 버릴 수 있습니다.", 409);
}

/**
 * @file src/lib/whiteboard/approve.test.ts
 * @description 후보 승인 등록 테스트입니다 (DB · 등록 서비스는 목).
 * 초보자 가이드: 같은 후보를 두 번 승인해도 한 번만 등록, 누락 · 실패면 PENDING 으로 되돌리고, 전체 승인은 그 실행 안에서만.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  whiteboardCandidate: { updateMany: vi.fn(), findUniqueOrThrow: vi.fn(), update: vi.fn(), findMany: vi.fn() },
  teamMember: { findMany: vi.fn(async () => [{ userId: "m1", user: { name: "김재욱" } }]) },
}));
const svc = vi.hoisted(() => ({
  createFieldIssue: vi.fn(async () => ({ success: true, data: { id: "fi1", code: "IS0009", title: "라벨" } })),
  createTask: vi.fn(async () => ({ success: true, task: { id: "t1", title: "수정" } })),
  createDiscussionItem: vi.fn(),
  createCustomerRequirement: vi.fn(),
  createMeetingMinute: vi.fn(async () => ({ success: true, data: { id: "mm1", code: "20261210-001", title: "주간회의" } })),
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/services/fieldIssueService", () => ({ createFieldIssue: svc.createFieldIssue }));
vi.mock("@/lib/services/taskService", () => ({ createTask: svc.createTask }));
vi.mock("@/lib/services/discussionItemService", () => ({ createDiscussionItem: svc.createDiscussionItem }));
vi.mock("@/lib/services/customerRequirementService", () => ({ createCustomerRequirement: svc.createCustomerRequirement }));
vi.mock("@/lib/services/meetingMinuteService", () => ({ createMeetingMinute: svc.createMeetingMinute }));

import { approveCandidate, approveRun, discardCandidate } from "./approve";

const me = { id: "u1", name: "나" };
const cand = (over: Record<string, unknown> = {}) => ({ id: "c1", runId: "r1", projectId: "pj", type: "FIELD_ISSUE", title: "라벨", fields: { title: "라벨" }, status: "APPROVING", ...over });

beforeEach(() => {
  vi.clearAllMocks();
  db.whiteboardCandidate.findUniqueOrThrow.mockResolvedValue(cand());
  db.whiteboardCandidate.updateMany.mockResolvedValue({ count: 1 });
});
const RELEASE = { where: { id: "c1", status: "APPROVING", claimedAt: expect.any(Date) }, data: { status: "PENDING", claimedAt: null } };

describe("approveCandidate", () => {
  it("동시에 두 번 승인해도 등록은 한 번, 하나는 409", async () => {
    db.whiteboardCandidate.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
    const results = await Promise.allSettled([approveCandidate("c1", me), approveCandidate("c1", me)]);
    expect(svc.createFieldIssue).toHaveBeenCalledTimes(1);
    expect(results.filter((r) => r.status === "rejected").map((r) => (r as PromiseRejectedResult).reason.status)).toEqual([409]);
    expect(results.find((r) => r.status === "fulfilled")).toMatchObject({ value: { entityType: "FIELD_ISSUE", entityId: "fi1", entityCode: "IS0009", link: "/dashboard/field-issues" } });
  });

  it("필수 누락이면 400 이고 PENDING 으로 되돌린다", async () => {
    db.whiteboardCandidate.updateMany.mockResolvedValue({ count: 1 });
    db.whiteboardCandidate.findUniqueOrThrow.mockResolvedValue(cand({ type: "DISCUSSION", fields: { title: "x", stage: "DESIGN" } }));
    await expect(approveCandidate("c1", me)).rejects.toMatchObject({ status: 400 });
    expect(svc.createDiscussionItem).not.toHaveBeenCalled();
    expect(db.whiteboardCandidate.updateMany).toHaveBeenLastCalledWith(RELEASE);
  });

  it("등록 서비스가 실패하면 PENDING 으로 되돌리고 오류를 전한다", async () => {
    db.whiteboardCandidate.updateMany.mockResolvedValue({ count: 1 });
    svc.createFieldIssue.mockResolvedValueOnce({ success: false, error: "프로젝트를 찾을 수 없습니다.", status: 404 } as never);
    await expect(approveCandidate("c1", me)).rejects.toMatchObject({ status: 404 });
    expect(db.whiteboardCandidate.updateMany).toHaveBeenLastCalledWith(RELEASE);
  });

  it("TASK 담당자 이름이 멤버에 없으면 담당자 없이 등록", async () => {
    db.whiteboardCandidate.updateMany.mockResolvedValue({ count: 1 });
    db.whiteboardCandidate.findUniqueOrThrow.mockResolvedValue(cand({ type: "TASK", fields: { title: "수정", assigneeName: "홍길동" } }));
    await approveCandidate("c1", me);
    expect((svc.createTask.mock.calls as unknown as Record<string, unknown>[][])[0][0]).toMatchObject({ title: "수정", projectId: "pj", creatorId: "u1" });
    expect((svc.createTask.mock.calls as unknown as Record<string, unknown>[][])[0][0].assigneeId).toBeUndefined();
  });

  it("TASK 담당자 이름이 멤버와 같으면 그 사람으로", async () => {
    db.whiteboardCandidate.updateMany.mockResolvedValue({ count: 1 });
    db.whiteboardCandidate.findUniqueOrThrow.mockResolvedValue(cand({ type: "TASK", fields: { title: "수정", assigneeName: "김재욱" } }));
    await approveCandidate("c1", me);
    expect((svc.createTask.mock.calls as unknown as Record<string, unknown>[][])[0][0]).toMatchObject({ assigneeId: "m1" });
  });
});

describe("approveCandidate 회의록", () => {
  it("회의록은 빈 내용 항목을 빼고 회의록 서비스로 등록, 작성자가 비면 승인한 사람", async () => {
    db.whiteboardCandidate.findUniqueOrThrow.mockResolvedValue(cand({ type: "MEETING_MINUTE", fields: {
      title: "주간회의", meetingDate: "2026-12-10", startTime: "10:00", items: [{ content: "라벨 수정", assignee: "유혁수", dueDate: "12/15" }, { content: " " }],
    } }));
    await expect(approveCandidate("c1", me)).resolves.toMatchObject({ entityType: "MEETING_MINUTE", entityCode: "20261210-001", link: "/dashboard/meeting-minutes" });
    expect((svc.createMeetingMinute.mock.calls as unknown as [string, Record<string, unknown>][])[0]).toEqual(["pj", expect.objectContaining({
      title: "주간회의", meetingDate: "2026-12-10", startTime: "10:00", author: "나",
      items: [{ content: "라벨 수정", assignee: "유혁수", dueDate: "12/15" }],
    })]);
  });
});

describe("approveCandidate 완료 표시 실패", () => {
  it("항목을 만든 뒤 완료 표시가 실패하면 PENDING 으로 되돌리지 않고 500 (다시 승인해 두 건 생기는 것 방지)", async () => {
    db.whiteboardCandidate.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
    await expect(approveCandidate("c1", me)).rejects.toMatchObject({ status: 500, message: expect.stringContaining("IS0009") });
    expect(svc.createFieldIssue).toHaveBeenCalledTimes(1);
    expect(db.whiteboardCandidate.updateMany).not.toHaveBeenCalledWith(RELEASE);
  });

  it("버림은 PENDING 과 2분 넘게 멈춘 APPROVING 만 받는다", async () => {
    await discardCandidate("c1", me, "USER");
    const where = (db.whiteboardCandidate.updateMany.mock.calls[0] as unknown as [{ where: { OR: { status: string }[] } }])[0].where;
    expect(where.OR.map((o) => o.status)).toEqual(["PENDING", "APPROVING"]);
  });
});

describe("approveRun", () => {
  it("그 실행의 PENDING 후보만, 기타(NONE)는 빼고 승인한다", async () => {
    // DB 가 where(그 실행 · PENDING · 기타 제외)로 거른 결과만 돌려준다고 보고, where 조건 자체를 검사한다
    db.whiteboardCandidate.findMany.mockResolvedValue([{ id: "c1", type: "FIELD_ISSUE" }]);
    db.whiteboardCandidate.updateMany.mockResolvedValue({ count: 1 });
    const r = await approveRun("r1", me);
    expect(db.whiteboardCandidate.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { runId: "r1", status: "PENDING", type: { not: "NONE" } } }));
    expect(r.approved).toHaveLength(1);
  });
});

/**
 * @file src/lib/services/customerRequirementService.test.ts
 * @description 고객요구사항 생성 서비스 테스트입니다 (DB 는 목).
 * 초보자 가이드: 관리번호는 프로젝트별 마지막 sequence 다음 번호로 RQIT_00001 형식이다.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  project: { findUnique: vi.fn(async () => ({ id: "pj", name: "행성" })) },
  customerRequirement: { findFirst: vi.fn(), create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({ id: "cr1", ...data })) },
  teamMember: { findMany: vi.fn(async () => []) },
  notification: { createMany: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({ prisma: db }));

import { createCustomerRequirement } from "./customerRequirementService";

beforeEach(() => vi.clearAllMocks());

describe("createCustomerRequirement", () => {
  it("마지막 sequence 7 → RQIT_00008", async () => {
    db.customerRequirement.findFirst.mockResolvedValue({ sequence: 7 });
    const r = await createCustomerRequirement({ projectId: "pj", functionName: "라벨", content: "LOT 출력" });
    expect(r).toMatchObject({ success: true, data: { code: "RQIT_00008", sequence: 8, applyStatus: "REVIEWING" } });
  });
  it("기능명이 없으면 400", async () => {
    await expect(createCustomerRequirement({ projectId: "pj", functionName: "", content: "x" })).resolves.toMatchObject({ success: false, status: 400 });
  });
});

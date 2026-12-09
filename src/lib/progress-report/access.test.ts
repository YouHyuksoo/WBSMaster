/**
 * @file src/lib/progress-report/access.test.ts
 * @description
 * 진행보고 권한 판정을 검사한다.
 *
 * 초보자 가이드:
 * 1. prisma 는 mock
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ member: null as null | { role: string }, aff: null as null | string }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    teamMember: { findUnique: vi.fn(async () => db.member) },
    user: { findUnique: vi.fn(async () => ({ affiliation: db.aff })) },
  },
}));

import { getProgressRole, isCustomerAffiliation } from "./access";

const u = (role = "USER") => ({ id: "u1", email: "a@b.c", role });

describe("access", () => {
  beforeEach(() => { db.member = null; db.aff = null; });
  it("고객사 소속 판정", () => {
    expect(["CLIENT", "HAENGSUNG", "DEVELOPER", "CONSULTING", "OUTSOURCING", "OTHER"].map(isCustomerAffiliation)).toEqual([true, true, false, false, false, false]);
    expect(isCustomerAffiliation(null)).toBe(false);
  });
  it("ADMIN · OWNER · MANAGER 는 PM", async () => {
    expect(await getProgressRole("p", u("ADMIN"))).toBe("PM");
    db.member = { role: "OWNER" };
    expect(await getProgressRole("p", u())).toBe("PM");
    db.member = { role: "MANAGER" }; db.aff = "CLIENT";
    expect(await getProgressRole("p", u())).toBe("PM");
  });
  it("MEMBER + CLIENT 는 고객사, MEMBER + DEVELOPER 는 멤버", async () => {
    db.member = { role: "MEMBER" }; db.aff = "CLIENT";
    expect(await getProgressRole("p", u())).toBe("CUSTOMER");
    db.aff = "DEVELOPER";
    expect(await getProgressRole("p", u())).toBe("MEMBER");
  });
});

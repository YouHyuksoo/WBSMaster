/**
 * @file src/app/api/progress-report/progress-report-auth.test.ts
 * @description
 * 진행보고 API 권한 규칙을 소스로 검사한다: 바꾸는 핸들러는 PM 만, 설정 조회는 고객사 차단.
 *
 * 초보자 가이드:
 * 1. 새 진행보고 라우트를 만들면 이 테스트가 자동으로 검사한다
 * 2. 예외: 문제 영역 GET 은 이슈 · 협의 입력 화면이 써서 멤버 누구나, 보고서 GET 은 고객사에 확정본만 (라우트 안에서 처리)
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

const DIR = join(process.cwd(), "src", "app", "api", "progress-report");
const files = (d: string): string[] => readdirSync(d).flatMap((n) => { const f = join(d, n); return statSync(f).isDirectory() ? files(f) : n === "route.ts" ? [f] : []; });
const handlers = (src: string) => { const hs = [...src.matchAll(/^export async function (GET|POST|PUT|PATCH|DELETE)\b/gm)]; return hs.map((m, i) => ({ method: m[1], body: src.slice(m.index!, hs[i + 1]?.index ?? src.length) })); };
const cases = files(DIR).flatMap((f) => handlers(readFileSync(f, "utf8")).map((h) => ({ key: `${relative(DIR, f).split(sep).slice(0, -1).join("/")} ${h.method}`, ...h })));

/** 고객사도 부를 수 있는 GET (이유) */
const OPEN_GET: Record<string, string> = {
  "areas GET": "이슈 · 협의 입력 화면의 영역 선택지 (프로젝트 멤버 누구나)",
  "report GET": "고객사는 확정본만 돌려준다 (getProgressRole 로 분기)",
  "report/pptx GET": "고객사는 확정본만 (getProgressRole 로 분기)",
  "role GET": "내 역할만 돌려준다 (화면 표시용, getProgressRole)",
};

describe("진행보고 API 권한", () => {
  it("라우트가 있다", () => expect(cases.length).toBeGreaterThan(5));
  it("바꾸는 핸들러(POST · PUT · PATCH · DELETE)는 PM 만", () => {
    expect(cases.filter((c) => c.method !== "GET" && !c.body.includes("assertPm(")).map((c) => c.key)).toEqual([]);
  });
  it("GET 은 고객사를 막거나 OPEN_GET 에 이유가 있다", () => {
    expect(cases.filter((c) => c.method === "GET" && !c.body.includes("assertNotCustomer(") && !OPEN_GET[c.key]).map((c) => c.key)).toEqual([]);
  });
  it("OPEN_GET 의 보고서 조회는 역할로 분기한다", () => {
    for (const c of cases.filter((x) => x.key.startsWith("report") && x.method === "GET")) expect(c.body).toContain("getProgressRole(");
  });
});

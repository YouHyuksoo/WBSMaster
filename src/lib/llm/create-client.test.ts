/**
 * @file src/lib/llm/create-client.test.ts
 * @description
 * createLLMClient 가 제공자별로 도구 호출 지원 여부를 맞게 노출하는지 확인합니다.
 *
 * 초보자 가이드:
 * - chatgpt · openai · openrouter 모두 도구 호출 · 그림 입력 지원 (Gemini · Mistral 은 2026-11-09 제거)
 * - 회귀: 429 재시도 래퍼가 supportsImages · generateWithImages 를 넘기지 않아 화이트보드가 그림을 못 보냈다.
 *   그래서 래퍼가 LLMClient 의 모든 기능을 직접 넘기는지 구조로 검사한다 (기능을 새로 더하면 래퍼도 고쳐야 통과).
 */

import { describe, expect, it } from "vitest";
import { createLLMClient } from "./index";
import { LLMClient } from "./client-base";

describe("createLLMClient", () => {
  it.each([
    ["chatgpt", true],
    ["openai", true],
    ["openrouter", true],
  ] as const)("%s supportsTools=%s", (provider, expected) => {
    expect(createLLMClient({ provider, apiKey: "k", model: "m" }).supportsTools).toBe(expected);
  });

  it.each(["chatgpt", "openai", "openrouter"] as const)("%s supportsImages=true", (provider) => {
    expect(createLLMClient({ provider, apiKey: "k", model: "m" }).supportsImages).toBe(true);
  });

  it("바깥 래퍼는 LLMClient 의 모든 기능을 안쪽으로 넘긴다", () => {
    const wrapper = Object.getPrototypeOf(createLLMClient({ provider: "openai", apiKey: "k", model: "m" }));
    const own = Object.getOwnPropertyNames(wrapper);
    const base = Object.getOwnPropertyNames(LLMClient.prototype).filter((n) => n !== "constructor");
    expect(base.filter((n) => !own.includes(n))).toEqual([]);
  });
});

/**
 * @file src/lib/llm/client-base.ts
 * @description
 * 모든 LLM 제공자 클라이언트의 기반 클래스입니다.
 *
 * 초보자 가이드:
 * - generate(prompt, systemPrompt): 텍스트 한 번 생성 (기존 SQL 파이프라인·주간보고 등이 사용)
 * - chatWithTools(messages, tools): 도구 호출을 지원하는 제공자만 구현한다 (supportsTools=true)
 * - usedFallback: 마지막 호출이 대체 제공자로 처리됐는지 (FallbackClient 가 설정)
 * - generateWithImages(prompt, systemPrompt, images): 글과 그림을 함께 보내 생성. 그림을 받는 제공자만 supportsImages=true.
 *   기본 구현은 그림을 버리고 generate 를 부르므로, 호출자는 supportsImages 로 먼저 판단한다 (화이트보드 분류)
 */

import type { LLMConfig } from "./config";
import type { ChatMessage, ToolDefinition, ToolTurn } from "./tool-calling";

/** AI 에 함께 보낼 그림 (base64, data URL 머리 없이) */
export interface LLMImage {
  mimeType: string;
  base64: string;
  /** 프롬프트에서 그림을 가리키는 이름 (예: 조각 id) */
  label: string;
}

export abstract class LLMClient {
  protected config: LLMConfig;
  usedFallback = false;

  constructor(config: LLMConfig) {
    this.config = config;
  }

  /** 도구 호출 지원 여부 */
  get supportsTools(): boolean {
    return false;
  }

  /** 그림 입력 지원 여부 */
  get supportsImages(): boolean {
    return false;
  }

  abstract generate(prompt: string, systemPrompt?: string): Promise<string>;

  /** 글 + 그림 생성. 기본은 그림을 무시한다 (supportsImages=false) */
  generateWithImages(prompt: string, systemPrompt: string, _images: LLMImage[]): Promise<string> {
    return this.generate(prompt, systemPrompt);
  }

  chatWithTools(_messages: ChatMessage[], _tools: ToolDefinition[]): Promise<ToolTurn> {
    return Promise.reject(new Error(`${this.config.provider} 제공자는 도구 호출을 지원하지 않습니다.`));
  }
}

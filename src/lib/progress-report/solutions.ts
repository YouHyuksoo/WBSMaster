/**
 * @file src/lib/progress-report/solutions.ts
 * @description
 * 이슈 해결책(A · B · C 안) JSON 을 읽고 검사한다. 이슈 API 와 진행보고가 같이 쓴다.
 *
 * 초보자 가이드:
 * 1. **parseSolutions**: 잘못된 값 · key 없는 항목 · key 중복을 걸러 낸다
 * 2. **validateIssueProgress**: 권장안 · 결정 기한 규칙 검사 (오류 문구 또는 null)
 */

export interface SolutionInput {
  key: string;
  content: string;
  effort?: string;
  scheduleImpact?: string;
  risk?: string;
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim());

/** DB · 요청의 solutions 값을 안전한 목록으로 */
export function parseSolutions(json: unknown): SolutionInput[] {
  if (!Array.isArray(json)) return [];
  const seen = new Set<string>();
  const out: SolutionInput[] = [];
  for (const raw of json) {
    if (!raw || typeof raw !== "object") continue;
    const o = raw as Record<string, unknown>;
    const key = str(o.key).toUpperCase();
    const content = str(o.content);
    if (!key || !content || seen.has(key)) continue;
    seen.add(key);
    out.push({ key, content, effort: str(o.effort), scheduleImpact: str(o.scheduleImpact), risk: str(o.risk) });
  }
  return out;
}

/** 이슈 진행보고 칸 규칙. 맞으면 null, 틀리면 오류 문구 */
export function validateIssueProgress(v: { solutions: SolutionInput[]; recommendedKey?: string | null; needsCustomerDecision?: boolean; decisionDueDate?: string | null }): string | null {
  if (v.recommendedKey && !v.solutions.some((s) => s.key === v.recommendedKey)) return "권장안이 해결책 목록에 없습니다.";
  if (v.needsCustomerDecision && !v.decisionDueDate) return "고객사 결정이 필요하면 결정 기한을 넣어야 합니다.";
  return null;
}

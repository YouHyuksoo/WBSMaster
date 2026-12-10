/**
 * @file src/lib/to-be/change-types-by-sfr.ts
 * @description 기능추적표 행의 SFR 번호(toBeCode)로 TO-BE 업무를 찾아 변화 유형을 모은다.
 *
 * 초보자 가이드:
 * 1. 기능추적표 "TO-BE 관리번호" 칸에는 SFR 번호가 들어 있다(예: SFR-012). TO-BE 업무는 sfrCodes 로 SFR 을 가진다
 * 2. SFR 하나가 여러 TO-BE 에 걸리면 변화 유형을 모두 모은다 (신규 → 개선 → 유지 → 폐지 순, 중복 없음)
 * 3. 기능추적표에 따로 입력하지 않는다 — TO-BE 를 고치면 같이 바뀐다
 * 4. 요구사항관리 "To-Be 관리번호"도 같은 규칙. 요구 번호(SFR · INR · PER 등)나 TO-BE 번호(TB-045) 둘 다 찾는다
 */

import type { ToBeChangeTypeKey } from "./labels";

const ORDER: ToBeChangeTypeKey[] = ["NEW", "IMPROVE", "KEEP", "RETIRE"];

/** SFR(요구) 번호 · TO-BE 번호 → 변화 유형 목록 */
export function changeTypeIndex(items: { sfrCodes: string[]; changeType: string; toBeManagementNo?: string }[]): Map<string, ToBeChangeTypeKey[]> {
  const sets = new Map<string, Set<string>>();
  for (const i of items) for (const code of [...i.sfrCodes, i.toBeManagementNo ?? ""]) {
    const k = code.trim();
    if (!k) continue;
    if (!sets.has(k)) sets.set(k, new Set());
    sets.get(k)!.add(i.changeType);
  }
  return new Map([...sets].map(([k, s]) => [k, ORDER.filter((t) => s.has(t))]));
}

/** 기능추적표 toBeCode(쉼표 · 공백으로 여러 개일 수 있음) → 변화 유형 목록 */
export function changeTypesOf(toBeCode: string | null, index: Map<string, ToBeChangeTypeKey[]>): ToBeChangeTypeKey[] {
  if (!toBeCode) return [];
  const s = new Set(toBeCode.split(/[,\s]+/).flatMap((c) => index.get(c) ?? []));
  return ORDER.filter((t) => s.has(t));
}

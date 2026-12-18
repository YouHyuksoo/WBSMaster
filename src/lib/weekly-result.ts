/**
 * @file src/lib/weekly-result.ts
 * @description 주간 업무보고와 고객 진행보고의 실적 상태와 저장 규칙.
 * 초보자 가이드:
 * 1. 확인 필요는 실적을 아직 적지 않은 계획에만 쓰며 담당자가 선택할 상태는 여섯 가지다.
 * 2. 기존 자료는 완료 여부와 진행률로 표시한다. 명시적으로 고른 진행중과 진척을 구별한다.
 */
export const RESULT_LABELS = {
  IN_PROGRESS: "진행중", ADVANCED: "진척", HOLD: "보류", POSTPONED: "연기", DELAYED: "지연", COMPLETED: "완료",
} as const;
export type ResultState = keyof typeof RESULT_LABELS;
export const RESULT_STATES = Object.keys(RESULT_LABELS) as ResultState[];
export type DisplayState = ResultState | "UNREPORTED";
export const STATE_LABELS = { ...RESULT_LABELS, UNREPORTED: "확인 필요" };
type Item = { resultState?: string | null; progress: number; isCompleted?: boolean };

export function isResultState(value: unknown): value is DisplayState {
  return typeof value === "string" && Object.hasOwn(STATE_LABELS, value);
}

export function getResultState(item: Item): DisplayState {
  if (item.isCompleted || item.progress >= 100) return "COMPLETED";
  if (isResultState(item.resultState)) return item.resultState;
  return item.progress > 0 ? "ADVANCED" : "IN_PROGRESS";
}

export function formatResultState(item: Item): string {
  const state = getResultState(item);
  const label = STATE_LABELS[state];
  return state !== "COMPLETED" && state !== "UNREPORTED" && item.progress > 0 ? `${label} ${item.progress}%` : label;
}

/** 실적 변경 시 완료 표시와 수치를 함께 맞춘다. */
export function resultUpdate(patch: Partial<Item>, current?: Item) {
  if (patch.resultState != null && !isResultState(patch.resultState)) return null;
  const amount = patch.progress ?? current?.progress ?? 0;
  if (!Number.isInteger(amount) || amount < 0 || amount > 100) return null;
  if (patch.resultState === "COMPLETED" || patch.isCompleted === true || patch.progress === 100)
    return { resultState: "COMPLETED", isCompleted: true, progress: 100 };
  const progress = amount === 100 ? 0 : amount;
  const previous = current?.resultState;
  const keep = previous !== "COMPLETED" && previous !== "UNREPORTED" ? previous : null;
  const resultState = patch.resultState ?? keep ?? (progress > 0 ? "ADVANCED" : "IN_PROGRESS");
  return { resultState, progress: resultState === "UNREPORTED" ? 0 : progress, isCompleted: false };
}

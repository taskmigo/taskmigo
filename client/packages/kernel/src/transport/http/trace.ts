export type OperationTrace = (phase: string, outcome?: string, cause?: unknown) => void;
export const httpTraces = new WeakMap<AbortSignal, OperationTrace>();

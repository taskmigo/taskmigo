import type { BrowserContext, TestInfo } from "@playwright/test";

export interface ExecutionTrace {
  traceId: string;
  spanId: string;
  traceparent: string;
  /** Writes the RPC spans seen so far. */
  flush(): void;
}

export function traceExecution(
  context: BrowserContext,
  testInfo: TestInfo,
  env?: NodeJS.ProcessEnv,
): Promise<ExecutionTrace>;

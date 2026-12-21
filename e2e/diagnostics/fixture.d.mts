import type { BrowserContext, TestInfo } from "@playwright/test";

export interface PropagatedTraceContext {
  traceId: string;
  spanId: string;
  traceparent: string;
}

export function propagateTraceContext(
  context: BrowserContext,
  testInfo: TestInfo,
  baseUrl: string | undefined,
  env?: NodeJS.ProcessEnv,
): Promise<PropagatedTraceContext | undefined>;

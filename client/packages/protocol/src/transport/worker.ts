declare const process: { env: { NODE_ENV: string; TASKMIGO_RPC_DIAGNOSTICS?: string } };

const development = process.env.NODE_ENV !== "production" || process.env.TASKMIGO_RPC_DIAGNOSTICS === "1";

const traceKeys = development ? new Set(["level", "contexts", "method", "preview", "traceparent"]) : undefined;
const controlKeys = new Set(["jsonrpc", "method", "params"]);
const parameterKeys = new Set(development ? ["id", "connection", "debug"] : ["id"]);

export const traceLevels = ["off", "error", "lifecycle", "message", "verbose"] as const;
export type TraceContext = "Main" | "Kernel" | "Language";
export interface TraceConfig {
  level: (typeof traceLevels)[number];
  contexts?: TraceContext[];
  method?: string;
  preview?: boolean;
  /** W3C parent of every span on this connection; set by E2E diagnostics, never by users. */
  traceparent?: string;
}
function record(value: unknown, keys: ReadonlySet<string>): value is Record<string, unknown> {
  return (
    !!value &&
    typeof value === "object" &&
    Object.getPrototypeOf(value) === Object.prototype &&
    Object.keys(value).every((key) => keys.has(key))
  );
}
export function isTraceConfig(value: unknown): value is TraceConfig {
  if (!traceKeys) {
    return false;
  }
  if (!record(value, traceKeys)) {
    return false;
  }
  const { level, contexts, method, preview, traceparent } = value;

  return (
    traceLevels.some((candidate) => candidate === level) &&
    (contexts === undefined ||
      (Array.isArray(contexts) &&
        contexts.length <= 3 &&
        contexts.every((item) => item === "Main" || item === "Kernel" || item === "Language"))) &&
    (method === undefined || (typeof method === "string" && method.length <= 130)) &&
    (preview === undefined || typeof preview === "boolean") &&
    (traceparent === undefined ||
      (typeof traceparent === "string" && /^00-[a-f0-9]{32}-[a-f0-9]{16}-[a-f0-9]{2}$/u.test(traceparent)))
  );
}
export function notification(method: string) {
  return { jsonrpc: "2.0", method } as const;
}

type LanguageControl = {
  jsonrpc: "2.0";
  method: "language.open" | "language.dispose";
  params: { id: string; connection?: number; debug?: TraceConfig };
};
// Keep the child entry independent of the business schema graph.
export function isLanguageControl(value: unknown): value is LanguageControl {
  if (!record(value, controlKeys)) {
    return false;
  }
  const { jsonrpc, method, params } = value;
  if (
    jsonrpc !== "2.0" ||
    (method !== "language.open" && method !== "language.dispose") ||
    !record(params, parameterKeys)
  ) {
    return false;
  }
  const { id } = params;

  return (
    typeof id === "string" &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/u.test(id) &&
    (!development ||
      ((params["connection"] === undefined || Number.isSafeInteger(params["connection"])) &&
        (params["debug"] === undefined || isTraceConfig(params["debug"]))))
  );
}

export interface TraceOptions {
  readonly debug?: TraceConfig | undefined;
  readonly connection?: number | undefined;
}

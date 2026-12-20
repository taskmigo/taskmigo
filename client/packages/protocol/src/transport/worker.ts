declare const process: { env: { NODE_ENV: string } };

const development = process.env.NODE_ENV !== "production";

const levels = ["off", "error", "lifecycle", "message", "verbose"] as const;
type Context = "Main" | "Kernel" | "Language";
export interface TraceConfig {
  level: (typeof levels)[number];
  contexts?: Context[];
  method?: string;
  preview?: boolean;
}
function record(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  return (
    !!value &&
    typeof value === "object" &&
    Object.getPrototypeOf(value) === Object.prototype &&
    Object.keys(value).every((key) => keys.includes(key))
  );
}
export function isTraceConfig(value: unknown): value is TraceConfig {
  if (!development) {
    return false;
  }
  if (!record(value, ["level", "contexts", "method", "preview"])) {
    return false;
  }
  const { level, contexts, method, preview } = value;

  return (
    levels.some((candidate) => candidate === level) &&
    (contexts === undefined ||
      (Array.isArray(contexts) &&
        contexts.length <= 3 &&
        contexts.every((item) => item === "Main" || item === "Kernel" || item === "Language"))) &&
    (method === undefined || (typeof method === "string" && method.length <= 130)) &&
    (preview === undefined || typeof preview === "boolean")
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
  if (!record(value, ["jsonrpc", "method", "params"])) {
    return false;
  }
  const { jsonrpc, method, params } = value;
  if (
    jsonrpc !== "2.0" ||
    (method !== "language.open" && method !== "language.dispose") ||
    !record(params, development ? ["id", "connection", "debug"] : ["id"])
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

const lspMethods = development
  ? new Set([
      "initialize",
      "initialized",
      "exit",
      "shutdown",
      "$/cancelRequest",
      "$/setTrace",
      "textDocument/didOpen",
      "textDocument/didClose",
      "textDocument/didChange",
      "textDocument/completion",
      "textDocument/publishDiagnostics",
      "taskmigo/syntaxUnavailable",
      "workspace/didChangeConfiguration",
    ])
  : undefined;

type Identity = string | number | null | undefined;

export function hostTrace() {
  try {
    if (development) {
      const config = JSON.parse(sessionStorage.getItem("taskmigo.rpc") ?? "null") as unknown;
      if (isTraceConfig(config) && config.level !== "off") {
        return config;
      }
    }
  } catch {
    return;
  }
}

function locationOf(error: unknown) {
  // Retain only line and column numbers, never exception text, URL, query strings or arguments.
  return error instanceof Error
    ? error.stack
        ?.slice(0, 4096)
        .split("\n")
        .slice(1)
        .map((line) => line.match(/:(\d+:\d+)\)?$/)?.[1])
        .find(Boolean)
    : undefined;
}

export function createTrace(config: TraceConfig | undefined, realm: Context, connection: number, session?: string) {
  if (!development || !config || config.level === "off" || (config.contexts && !config.contexts.includes(realm))) {
    return;
  }
  const level = levels.indexOf(config.level);
  const filter = config.method;

  return (
    phase: string,
    method?: string,
    id?: Identity,
    outcome = "ok",
    started?: number,
    cause?: unknown,
    payload?: unknown,
  ) => {
    try {
      const failed = outcome !== "ok";
      const lifecycle = ["open", "close", "ready"].includes(phase);
      const minimum = phase.startsWith("http") ? 4 : 3;
      if (!failed && level < (lifecycle ? 2 : minimum)) {
        return;
      }
      if (filter && method && !(filter.endsWith("*") ? method.startsWith(filter.slice(0, -1)) : method === filter)) {
        return;
      }
      const inbound = phase.startsWith("receive") ? "in" : "local";
      const direction = phase.startsWith("send") ? "out" : inbound;
      const requestKind = id === undefined ? "notification" : "request";
      const kind = phase.includes("response") ? "response" : requestKind;
      const category = cause instanceof Error ? "Error" : undefined;
      const preview = config.preview && method === "runtime.ping" && payload === "ready" ? "ready" : undefined;

      console.debug("[rpc]", {
        realm,
        connection,
        session,
        phase,
        method: session && method && !lspMethods?.has(method) ? "other" : method,
        id: typeof id === "string" && !/^\d{1,16}$/u.test(id) ? "redacted" : id,
        kind,
        direction,
        outcome,
        elapsedMs: started === undefined ? undefined : performance.now() - started,
        cause: cause instanceof TypeError ? "TypeError" : category,
        location: locationOf(cause),
        preview,
      });
    } catch {
      // A broken console or diagnostic accessor cannot affect dispatch.
    }
  };
}
export type RpcTrace = ReturnType<typeof createTrace>;
export interface TraceOptions {
  readonly debug?: TraceConfig | undefined;
  readonly connection?: number | undefined;
}

// A single weak registry per realm keeps diagnostics off the transport instances.
// Callers guard the entire call so production also drops arguments and timers.
let traces: WeakMap<object, NonNullable<RpcTrace>> | undefined;

export function bindTrace(owner: object, realm: Context, options: TraceOptions, session?: string) {
  const trace = createTrace(options.debug, realm, options.connection ?? 0, session);
  if (trace) {
    traces ??= new WeakMap();
    traces.set(owner, trace);
    trace("open");
  }
}

export function traceFor(owner: object) {
  return traces?.get(owner);
}

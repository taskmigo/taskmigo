import { traceLevels, type TraceContext, isTraceConfig, type TraceConfig, type TraceOptions } from "./worker.ts";
declare const process: { env: { NODE_ENV: string; TASKMIGO_RPC_DIAGNOSTICS?: string } };
const development = process.env.NODE_ENV !== "production" || process.env.TASKMIGO_RPC_DIAGNOSTICS === "1";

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

// Both realms derive the same span ID from the shared connection parent, so RPC envelopes stay unchanged.
function deriveSpanId(...parts: unknown[]) {
  const text = JSON.stringify(parts);

  return [2_166_136_261, 16_777_619]
    .map((seed) => {
      let hash = seed;
      for (let index = 0; index < text.length; index++) {
        hash = Math.imul(hash ^ (text.codePointAt(index) ?? 0), 16_777_619);
      }

      return ((hash ^ (hash >>> 15)) >>> 0).toString(16).padStart(8, "0");
    })
    .join("");
}

/** Locates one event in the distributed trace: a call has its own span, everything else belongs to its owner. */
function spanOf(traceparent: string, realm: TraceContext, session: string | undefined, call: Identity) {
  const [, traceId, connection] = traceparent.split("-");
  if (call !== undefined) {
    return {
      traceId,
      spanId: deriveSpanId(connection, realm, call),
      parentSpanId: realm === "Main" ? connection : deriveSpanId(connection, "Main", call),
    };
  }
  if (realm === "Main") {
    return { traceId, spanId: connection };
  }

  return {
    traceId,
    spanId: deriveSpanId(connection, realm, session, "lifecycle"),
    parentSpanId: realm === "Language" ? deriveSpanId(connection, "Kernel", session, "lifecycle") : connection,
  };
}

export function createTrace(
  config: TraceConfig | undefined,
  realm: TraceContext,
  connection: number,
  session?: string,
) {
  if (!development || !config || config.level === "off" || (config.contexts && !config.contexts.includes(realm))) {
    return;
  }
  const level = traceLevels.indexOf(config.level);
  const filter = config.method;

  return (
    phase: string,
    method?: string,
    id?: Identity,
    outcome = "ok",
    started?: number,
    cause?: unknown,
    payload?: unknown,
    call = false,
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

      const record = {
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
      };

      if (config.traceparent) {
        // A single string survives navigation, unlike an object handle the collector must resolve later.
        const time = performance.timeOrigin + performance.now();
        const span = spanOf(config.traceparent, realm, session, call ? id : undefined);
        console.debug("[rpc]", JSON.stringify({ ...record, ...span, time }));
      } else {
        console.debug("[rpc]", record);
      }
    } catch {
      // A broken console or diagnostic accessor cannot affect dispatch.
    }
  };
}

type RpcTrace = ReturnType<typeof createTrace>;
// A single weak registry per realm keeps diagnostics off the transport instances.
let traces: WeakMap<object, NonNullable<RpcTrace>> | undefined;
const parents = /* @__PURE__ */ new WeakMap<object, string>();

export function bindTrace(owner: object, realm: TraceContext, options: TraceOptions, session?: string) {
  const trace = createTrace(options.debug, realm, options.connection ?? 0, session);
  if (trace) {
    traces ??= new WeakMap();
    traces.set(owner, trace);
    if (options.debug?.traceparent) {
      parents.set(owner, options.debug.traceparent);
    }
    trace("open");
  }
}

function traceFor(owner: object) {
  return traces?.get(owner);
}

export function event(owner: object, phase: string, method?: string, id?: Identity, outcome?: string, error?: unknown) {
  traceFor(owner)?.(phase, method, id, outcome, undefined, error);
}

export function close(owner: object, outcome = "ok") {
  event(owner, "close", undefined, undefined, outcome);
  traces?.delete(owner);
}

interface Call {
  tracestate: string | undefined;
  trace: NonNullable<RpcTrace>;
  started: number;
  method: string | undefined;
  id: Identity;
  phase: string;
  outcome: string;
}
const calls = /* @__PURE__ */ new WeakMap<object, Call>();

export function begin(
  owner: object,
  phase: "send" | "receive",
  method: string | undefined,
  id: Identity,
  key?: object,
) {
  const trace = traceFor(owner);
  if (!trace) {
    return;
  }
  const parent = parents.get(owner);

  const call = {
    trace,
    method,
    id,
    started: performance.now(),
    phase: "handler",
    outcome: "ok",
    // Kernel HTTP requests name their RPC span as the last vendor parent.
    tracestate: parent && id !== undefined ? "taskmigo=" + spanOf(parent, "Kernel", undefined, id).spanId : undefined,
  };

  if (key) {
    calls.set(key, call);
  }
  trace(phase, method, id, undefined, undefined, undefined, undefined, true);

  return call;
}

export function attach(call: Call | undefined, signal: AbortSignal) {
  if (call) {
    calls.set(signal, call);
  }
}

function emit(call: Call, phase: string, outcome = "ok", error?: unknown, result?: unknown) {
  call.trace(phase, call.method, call.id, outcome, call.started, error, result, true);
}

type Reply = { id: Identity; error?: { message: string }; result?: unknown };
export function reply(call: Call | undefined, message: Reply) {
  if (call) {
    emit(call, "send.response", message.error?.message);
  }
}

export function received(owner: object, pending: object | undefined, message: Reply) {
  const call = pending && calls.get(pending);
  if (call) {
    emit(call, "receive.response", message.error?.message, undefined, message.result);
  } else {
    event(owner, "receive.response", undefined, message.id, "late");
  }
}

export function cancel(key: object, outcome: string) {
  const call = calls.get(key);
  if (call) {
    emit(call, "send.cancel", outcome);
  }
}

export function inputError(call: Call | undefined, error: unknown) {
  if (call) {
    emit(call, "input", "INVALID_PARAMS", error);
  }
}

export function step(signal: AbortSignal, phase: string, outcome?: string) {
  const call = calls.get(signal);
  if (call) {
    emit(call, phase, outcome);
  }
}

export function phase(signal: AbortSignal, phase: string) {
  const call = calls.get(signal);
  if (call) {
    call.phase = phase;
  }
}

export function failure(signal: AbortSignal, outcome: string, error?: unknown) {
  const call = calls.get(signal);
  if (call && call.outcome === "ok") {
    call.outcome = outcome;
    emit(call, call.phase, outcome, error);
  }
}

export function settled(signal: AbortSignal) {
  const call = calls.get(signal);
  if (call) {
    emit(call, "settled", signal.aborted ? "aborted" : call.outcome);
  }
}

/** W3C headers for a request issued by this operation. The server keeps the test execution as its parent. */
export function requestHeaders(signal: AbortSignal): Record<string, string> {
  const tracestate = calls.get(signal)?.tracestate;

  return tracestate ? { tracestate } : {};
}

export function hostOptions(connection: number) {
  const debug = hostTrace();
  if (!debug?.traceparent) {
    return { connection, debug };
  }
  // Give every connection its own parent span: connection and call numbers restart with each document.
  const [version, traceId, test, flags] = debug.traceparent.split("-");
  const span = deriveSpanId(test, connection, performance.timeOrigin, Math.random());

  return { connection, debug: { ...debug, traceparent: [version, traceId, span, flags].join("-") } };
}

export function workerOptions(connection: number, debug?: TraceConfig) {
  return { connection, debug };
}

export function connectionParameters(id: number, options: TraceOptions | undefined) {
  if (options?.debug) {
    return { id, debug: options.debug };
  }
}

export function sessionParameters(id: string, options: TraceOptions) {
  if (options.debug) {
    return { id, connection: options.connection ?? 0, debug: options.debug };
  }
}

export function workerFailure(options: TraceOptions | undefined) {
  createTrace(options?.debug, "Main", options?.connection ?? 0)?.(
    "close",
    "kernel.connect",
    undefined,
    "WORKER_FAILURE",
  );
}

export function observeLanguage<T extends object>(port: MessagePort, writer: { write(message: T): Promise<void> }) {
  const trace = traceFor(port);
  if (!trace) {
    return;
  }

  port.addEventListener("message", ({ data }: MessageEvent<{ method?: string; id?: number }>) =>
    trace("receive", data?.method, data?.id),
  );

  const write = writer.write.bind(writer);

  writer.write = (message) => {
    const { method, id } = message as { method?: string; id?: number };
    trace(method ? "send" : "send.response", method, id, "error" in message ? "failure" : "ok");

    return write(message);
  };
}

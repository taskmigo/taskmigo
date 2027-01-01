import { createClient, createContractClient, type ClientOptions, type OperationOptions } from "@taskmigo/sdk";
import { contracts, defineService, isBoundedPayload, contractVersion, runtimeContract } from "@taskmigo/protocol";
import { afterEach, expect, expectTypeOf, test, vi } from "vitest";
import { createDefaultModules } from "#/kernel.ts";
import {
  connectKernel,
  connectContractKernel,
  defineContractHandler,
  type KernelModules,
  type KernelOptions,
} from "#/index.ts";
import { Browsers, Features } from "../../../test/tags";

const cleanup: (() => void)[] = [];

afterEach(() => {
  for (const close of cleanup.splice(0)) {
    close();
  }
});

function open(
  handlers?: KernelModules,
  timeoutMs = 5000,
  kernelOptions: KernelOptions = {},
  clientOptions: ClientOptions = {},
) {
  const connection = connectKernel(handlers, kernelOptions);
  const client = createClient(connection.port, { timeoutMs, ...clientOptions });

  cleanup.push(connection.close, client.close);

  return { connection, client, sdk: client.sdk };
}

function rawRequest(port: MessagePort, data: unknown): Promise<unknown> {
  return new Promise((resolve) => {
    port.addEventListener("message", (event: MessageEvent<unknown>) => resolve(event.data), { once: true });
    port.start();
    port.postMessage(data);
  });
}

test(
  "multiple consumers reuse the same SDK and native channel",
  { tags: [Features.Platform, Browsers.Fine] },
  async () => {
    const { sdk } = open();
    const tickets = () => sdk.runtime.ping();
    const people = () => sdk.runtime.ping();

    await expect(Promise.all([tickets(), people(), tickets()])).resolves.toEqual(["ready", "ready", "ready"]);
  },
);

test(
  "kernel validates request input, envelope, method and protocol version",
  { tags: [Features.Platform, Browsers.Fine] },
  async () => {
    const connection = connectKernel();

    cleanup.push(connection.close, () => connection.port.close());

    const request = {
      jsonrpc: "2.0",
      id: "one",
      method: "runtime.ping",
      params: { version: contractVersion, input: {} },
    };

    await expect(
      rawRequest(connection.port, { ...request, params: { version: contractVersion, input: { appId: "people" } } }),
    ).resolves.toMatchObject({
      id: "one",
      error: { message: "INVALID_PARAMS" },
    });

    await expect(rawRequest(connection.port, { ...request, appId: "people" })).resolves.toMatchObject({
      error: { message: "INVALID_REQUEST" },
    });

    await expect(
      rawRequest(connection.port, { ...request, params: { ...request.params, version: contractVersion + 1 } }),
    ).resolves.toMatchObject({
      error: { message: "UNSUPPORTED_VERSION" },
    });

    await expect(rawRequest(connection.port, { ...request, method: "unregistered" })).resolves.toMatchObject({
      error: { message: "UNKNOWN_METHOD" },
    });

    await expect(rawRequest(connection.port, request)).resolves.toMatchObject({
      id: "one",
      result: "ready",
    });
  },
);

test("kernel termination closes the shared SDK connection", { tags: [Features.Platform, Browsers.Fine] }, async () => {
  const { connection, client, sdk } = open();

  const terminated = new Promise<void>((resolve) => {
    client.onTerminated(resolve);
  });

  connection.close();
  await terminated;
  await expect(sdk.runtime.ping()).rejects.toMatchObject({ code: "CLOSED" });
});

test("SDK validates response data received from its peer", { tags: [Features.Platform, Browsers.Fine] }, async () => {
  const channel = new MessageChannel();
  const client = createClient(channel.port1);
  const { sdk } = client;

  cleanup.push(() => channel.port2.close(), client.close);

  channel.port2.addEventListener("message", (event: MessageEvent<{ id: string }>) => {
    channel.port2.postMessage({
      jsonrpc: "2.0",
      id: event.data.id,
      result: "unexpected",
    });
  });

  channel.port2.start();

  await expect(sdk.runtime.ping()).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
});

test(
  "a missing reply times out and local close rejects outstanding requests",
  { tags: [Features.Platform, Browsers.Fine] },
  async () => {
    const channel = new MessageChannel();
    const client = createClient(channel.port1, { timeoutMs: 50 });
    const { sdk } = client;

    cleanup.push(() => channel.port2.close(), client.close);
    await expect(sdk.runtime.ping()).rejects.toMatchObject({ code: "TIMEOUT" });

    const pending = sdk.runtime.ping();
    const rejection = expect(pending).rejects.toMatchObject({ code: "CLOSED" });

    client.close();
    await rejection;
    await expect(sdk.runtime.ping()).rejects.toMatchObject({ code: "CLOSED" });
  },
);

function deferredOperation() {
  const signals: AbortSignal[] = [];
  const finish: (() => void)[] = [];

  const handlers: KernelModules = {
    ...createDefaultModules(),
    runtime: {
      ping: (_input, { signal }) =>
        new Promise((resolve) => {
          signals.push(signal);
          finish.push(() => resolve("ready"));
        }),
    },
  };

  return { handlers, signals, finish };
}

test("pre-aborted requests never reach the Kernel", { tags: [Features.Platform, Browsers.Fine] }, async () => {
  const { handlers, signals, finish } = deferredOperation();
  const { sdk } = open(handlers);
  const controller = new AbortController();

  controller.abort();
  await expect(sdk.runtime.ping({ signal: controller.signal })).rejects.toMatchObject({ name: "AbortError" });

  const valid = sdk.runtime.ping();

  await expect.poll(() => signals.length).toBe(1);
  finish[0]?.();
  await expect(valid).resolves.toBe("ready");
});

test(
  "cancel aborts only the matching running operation and ignores its late result",
  { tags: [Features.Platform, Browsers.Fine] },
  async () => {
    const { handlers, signals, finish } = deferredOperation();
    const { sdk } = open(handlers);
    const controller = new AbortController();
    const first = sdk.runtime.ping({ signal: controller.signal });
    const second = sdk.runtime.ping();
    const rejection = expect(first).rejects.toMatchObject({ name: "AbortError" });

    await expect.poll(() => signals.length).toBe(2);
    controller.abort();
    await rejection;
    await expect.poll(() => signals[0]?.aborted).toBe(true);
    expect(signals[1]?.aborted).toBe(false);
    finish[0]?.();
    finish[1]?.();
    await expect(second).resolves.toBe("ready");

    const third = sdk.runtime.ping();

    await expect.poll(() => signals.length).toBe(3);
    finish[2]?.();
    await expect(third).resolves.toBe("ready");
  },
);

test(
  "timeout propagates cancellation to the running Kernel handler",
  { tags: [Features.Platform, Browsers.Fine] },
  async () => {
    const { handlers, signals, finish } = deferredOperation();
    const { sdk } = open(handlers, 250);
    const pending = sdk.runtime.ping();
    const rejection = expect(pending).rejects.toMatchObject({ code: "TIMEOUT" });

    await rejection;
    await expect.poll(() => signals[0]?.aborted).toBe(true);
    finish[0]?.();
  },
);

test(
  "aborting after success does not cancel another operation",
  { tags: [Features.Platform, Browsers.Fine] },
  async () => {
    const { handlers, signals, finish } = deferredOperation();
    const { sdk } = open(handlers);
    const controller = new AbortController();
    const first = sdk.runtime.ping({ signal: controller.signal });

    await expect.poll(() => signals.length).toBe(1);
    finish[0]?.();
    await expect(first).resolves.toBe("ready");

    const second = sdk.runtime.ping();

    controller.abort();
    await expect.poll(() => signals.length).toBe(2);
    expect(signals[0]?.aborted).toBe(false);
    expect(signals[1]?.aborted).toBe(false);
    finish[1]?.();
    await expect(second).resolves.toBe("ready");
  },
);

test.each(["sdk", "kernel"] as const)(
  "%s closure aborts all active operations",
  { tags: [Features.Platform, Browsers.Fine] },
  async (owner) => {
    const { handlers, signals, finish } = deferredOperation();
    const { connection, client, sdk } = open(handlers);
    const first = sdk.runtime.ping();
    const second = sdk.runtime.ping();

    const rejection = Promise.all([
      expect(first).rejects.toMatchObject({ code: "CLOSED" }),
      expect(second).rejects.toMatchObject({ code: "CLOSED" }),
    ]);

    await expect.poll(() => signals.length).toBe(2);
    if (owner === "sdk") {
      client.close();
    } else {
      connection.close();
    }

    await rejection;
    await expect.poll(() => signals.every((signal) => signal.aborted)).toBe(true);
    finish[0]?.();
    finish[1]?.();
  },
);

test.each(["sdk", "kernel"] as const)(
  "%s shutdown waits for aborted handlers to settle",
  { tags: [Features.Platform, Browsers.Fine] },
  async (owner) => {
    const { handlers, signals, finish } = deferredOperation();
    const { connection, client, sdk } = open(handlers);
    const first = sdk.runtime.ping();
    const second = sdk.runtime.ping();

    const rejection = Promise.all([
      expect(first).rejects.toMatchObject({ code: "CLOSED" }),
      expect(second).rejects.toMatchObject({ code: "CLOSED" }),
    ]);

    await expect.poll(() => signals.length).toBe(2);
    if (owner === "sdk") {
      client.close();
      await expect.poll(() => signals.every((signal) => signal.aborted)).toBe(true);
    }
    let drained = false;

    const shutdown = connection.shutdown().then(() => {
      drained = true;
    });

    try {
      await rejection;
      expect(signals.every((signal) => signal.aborted)).toBe(true);
      await expect(sdk.runtime.ping()).rejects.toMatchObject({ code: "CLOSED" });
      expect(drained).toBe(false);
      finish[0]?.();
      await Promise.resolve();
      expect(drained).toBe(false);
    } finally {
      finish[0]?.();
      finish[1]?.();
      await shutdown;
    }
    expect(drained).toBe(true);
    await expect(connection.shutdown()).resolves.toBeUndefined();
  },
);

test(
  "additional contracts derive SDK methods and typed handlers without transport changes",
  { tags: [Features.Platform, Browsers.Fine] },
  async () => {
    const ready = runtimeContract.ping.output;

    const echo = defineService({
      first: { input: ready.array(), output: ready },
      values: { output: ready.array() },
    });

    const definitions = { runtime: runtimeContract, echo };

    const handlers = {
      runtime: defineContractHandler(runtimeContract, { ping: (): "ready" => "ready" }),
      echo: defineContractHandler(echo, {
        first: (input, { signal }) => {
          expectTypeOf(input).toEqualTypeOf<"ready"[]>();
          expectTypeOf(signal).toEqualTypeOf<AbortSignal>();

          return input[0] ?? "ready";
        },
        values: (): "ready"[] => ["ready"],
      }),
    };

    const connection = connectContractKernel(definitions, handlers);
    const client = createContractClient(definitions, connection.port);
    const { sdk } = client;

    cleanup.push(connection.close, client.close);

    expectTypeOf(sdk.echo.first).toEqualTypeOf<(input: "ready"[], options?: OperationOptions) => Promise<"ready">>();
    expectTypeOf<Parameters<typeof sdk.echo.first>[0]>().toEqualTypeOf<"ready"[]>();
    expectTypeOf<Parameters<typeof sdk.echo.first>[1]>().toEqualTypeOf<OperationOptions | undefined>();
    expectTypeOf(sdk.echo.values).returns.toEqualTypeOf<Promise<"ready"[]>>();

    await expect(Promise.all([sdk.runtime.ping(), sdk.echo.first(["ready"]), sdk.echo.values()])).resolves.toEqual([
      "ready",
      "ready",
      ["ready"],
    ]);
  },
);

test(
  "application SDK exposes only immutable service capabilities",
  { tags: [Features.Platform, Browsers.Fine] },
  async () => {
    const { sdk, client } = open();

    expect(Object.isFrozen(sdk)).toBe(true);
    expect(Object.isFrozen(sdk.runtime)).toBe(true);
    expect(Object.isFrozen(contracts.runtime.ping)).toBe(true);
    expect(Object.hasOwn(sdk, "close")).toBe(false);
    expect(Object.hasOwn(sdk, "onTerminated")).toBe(false);
    expect(Reflect.set(sdk.runtime, "ping", () => "unexpected")).toBe(false);
    await expect(sdk.runtime.ping()).resolves.toBe("ready");
    client.close();
    await expect(sdk.runtime.ping()).rejects.toMatchObject({ code: "CLOSED" });
  },
);

test(
  "module registration rejects reserved names, ancestor methods and accessors",
  { tags: [Features.Platform, Browsers.Fine] },
  () => {
    const ready = runtimeContract.ping.output;

    expect(() => defineService({ constructor: { output: ready } })).toThrow(TypeError);
    expect(() => defineService({ "a.b": { output: ready } })).toThrow(TypeError);

    expect(() =>
      connectContractKernel({ close: runtimeContract }, { close: { ping: (): "ready" => "ready" } }),
    ).toThrow(TypeError);

    class InheritedHandler {
      ping(): "ready" {
        return "ready";
      }
    }

    class Derived extends InheritedHandler {}

    expect(() => connectKernel({ ...createDefaultModules(), runtime: new Derived() })).toThrow(TypeError);

    const accessor = {
      get ping(): () => "ready" {
        throw new Error("Accessor must not execute during registration");
      },
    };

    expect(() => connectKernel({ ...createDefaultModules(), runtime: accessor })).toThrow(TypeError);
  },
);

test(
  "class modules bind their receiver and expose only declared methods",
  { tags: [Features.Platform, Browsers.Fine] },
  async () => {
    class RuntimeModule {
      readonly #ready = "ready" as const;

      ping() {
        return this.#ready;
      }

      internal() {
        throw new Error("Undeclared method must not execute");
      }
    }

    const connection = connectKernel({ ...createDefaultModules(), runtime: new RuntimeModule() });
    const client = createClient(connection.port);

    cleanup.push(connection.close, client.close);
    await expect(client.sdk.runtime.ping()).resolves.toBe("ready");
    expect(Object.hasOwn(client.sdk.runtime, "internal")).toBe(false);

    const raw = connectKernel({ ...createDefaultModules(), runtime: new RuntimeModule() });

    cleanup.push(raw.close, () => raw.port.close());

    await expect(
      rawRequest(raw.port, {
        jsonrpc: "2.0",
        id: "hidden",
        method: "runtime.internal",
        params: { version: contractVersion, input: {} },
      }),
    ).resolves.toMatchObject({ error: { message: "UNKNOWN_METHOD" } });
  },
);

test(
  "SDK limits outstanding calls without sending excess requests",
  { tags: [Features.Platform, Browsers.Fine] },
  async () => {
    const { handlers, signals, finish } = deferredOperation();
    const { sdk } = open(handlers, 5000, {}, { maxInFlight: 1 });
    const first = sdk.runtime.ping();

    await expect.poll(() => signals.length).toBe(1);
    await expect(sdk.runtime.ping()).rejects.toMatchObject({ code: "RESOURCE_LIMIT" });
    expect(signals).toHaveLength(1);
    finish[0]?.();
    await expect(first).resolves.toBe("ready");
  },
);

test(
  "cancelled operations occupy Kernel capacity until their handlers settle",
  { tags: [Features.Platform, Browsers.Fine] },
  async () => {
    const { handlers, signals, finish } = deferredOperation();
    const { sdk } = open(handlers, 5000, { maxInFlight: 1 });
    const controller = new AbortController();
    const first = sdk.runtime.ping({ signal: controller.signal });
    const rejection = expect(first).rejects.toMatchObject({ name: "AbortError" });

    await expect.poll(() => signals.length).toBe(1);
    controller.abort();
    await rejection;
    await expect.poll(() => signals[0]?.aborted).toBe(true);
    await expect(sdk.runtime.ping()).rejects.toMatchObject({ code: "RESOURCE_LIMIT" });
    finish[0]?.();

    const next = sdk.runtime.ping();

    await expect.poll(() => signals.length).toBe(2);
    finish[1]?.();
    await expect(next).resolves.toBe("ready");
  },
);

test(
  "Kernel deadline aborts work independently of the SDK timeout",
  { tags: [Features.Platform, Browsers.Fine] },
  async () => {
    const { handlers, signals, finish } = deferredOperation();
    const { sdk } = open(handlers, 5000, { maxInFlight: 1, executionTimeoutMs: 100 });
    const first = sdk.runtime.ping();

    await expect(first).rejects.toMatchObject({ code: "TIMEOUT" });
    expect(signals[0]?.aborted).toBe(true);
    await expect(sdk.runtime.ping()).rejects.toMatchObject({ code: "RESOURCE_LIMIT" });
    finish[0]?.();
  },
);

test(
  "payload budget rejects oversized, deeply nested and non-wire values",
  { tags: [Features.Platform, Browsers.Fine] },
  () => {
    const cyclic: unknown[] = [];

    cyclic.push(cyclic);
    expect(isBoundedPayload(cyclic, 1024)).toBe(false);
    expect(isBoundedPayload(new Uint8Array(1024), 1024)).toBe(false);
    expect(isBoundedPayload("a".repeat(1024), 1024)).toBe(false);
    const sparse: unknown[] = [];

    sparse.length = 100_000;
    expect(isBoundedPayload(sparse, 1024)).toBe(false);
    expect(isBoundedPayload({ value: ["ready"] }, 1024)).toBe(true);

    let nested: unknown = "ready";
    for (let index = 0; index < 40; index += 1) {
      nested = { value: nested };
    }

    expect(isBoundedPayload(nested, 4096)).toBe(false);
  },
);

test(
  "Kernel rejects oversized raw payload before handler execution",
  { tags: [Features.Platform, Browsers.Fine] },
  async () => {
    const { handlers, signals } = deferredOperation();
    const connection = connectKernel(handlers, { maxPayloadBytes: 64 });

    cleanup.push(connection.close, () => connection.port.close());

    await expect(
      rawRequest(connection.port, {
        jsonrpc: "2.0",
        id: "oversized",
        method: "runtime.ping",
        params: { version: contractVersion, input: "a".repeat(128) },
      }),
    ).resolves.toMatchObject({ error: { message: "PAYLOAD_LIMIT" } });

    expect(signals).toHaveLength(0);
  },
);

test(
  "malformed duplicate ID and unknown cancellation cannot corrupt the original request",
  { tags: [Features.Platform, Browsers.Fine] },
  async () => {
    const { handlers, signals, finish } = deferredOperation();
    const connection = connectKernel(handlers);

    cleanup.push(connection.close, () => connection.port.close());

    const request = {
      jsonrpc: "2.0",
      id: "original",
      method: "runtime.ping",
      params: { version: contractVersion, input: {} },
    };

    const response = rawRequest(connection.port, request);

    await expect.poll(() => signals.length).toBe(1);
    connection.port.postMessage({ ...request, extra: true });
    connection.port.postMessage(request);
    connection.port.postMessage({ jsonrpc: "2.0", method: "$/cancelRequest", params: { id: "unknown" } });

    await expect(rawRequest(connection.port, { ...request, id: "barrier", method: "unknown" })).resolves.toMatchObject({
      id: "barrier",
      error: { message: "UNKNOWN_METHOD" },
    });
    // The barrier response is received by the original listener if it is still pending.

    await expect(response).resolves.toMatchObject({ id: "barrier" });
    expect(signals[0]?.aborted).toBe(false);
    expect(signals).toHaveLength(1);

    const completed = new Promise<unknown>((resolve) => {
      connection.port.addEventListener("message", (event: MessageEvent<unknown>) => resolve(event.data), {
        once: true,
      });
    });

    finish[0]?.();
    await expect(completed).resolves.toMatchObject({ id: "original", result: "ready" });
  },
);

test("SDK rejects an oversized input before transport", { tags: [Features.Platform, Browsers.Fine] }, async () => {
  const { port1, port2 } = new MessageChannel();
  const ready = runtimeContract.ping.output;

  const definitions = {
    echo: defineService({ first: { input: ready.array(), output: ready } }),
  };

  const client = createContractClient(definitions, port1, { maxPayloadBytes: 64 });
  let received = 0;

  cleanup.push(client.close, () => port2.close());

  port2.addEventListener("message", () => {
    received += 1;
  });

  port2.start();

  await expect(client.sdk.echo.first(Array.from({ length: 50 }, (): "ready" => "ready"))).rejects.toMatchObject({
    code: "PAYLOAD_LIMIT",
  });

  expect(received).toBe(0);
});

test(
  "Kernel rejects an oversized handler output before sending it",
  { tags: [Features.Platform, Browsers.Fine] },
  async () => {
    const ready = runtimeContract.ping.output;

    const definitions = {
      echo: defineService({ values: { output: ready.array() } }),
    };

    const connection = connectContractKernel(
      definitions,
      { echo: { values: (): "ready"[] => Array.from({ length: 50 }, (): "ready" => "ready") } },
      { maxPayloadBytes: 64 },
    );

    const client = createContractClient(definitions, connection.port);

    cleanup.push(connection.close, client.close);
    await expect(client.sdk.echo.values()).rejects.toMatchObject({ code: "PAYLOAD_LIMIT" });
  },
);

test(
  "batches correlate numeric and string IDs and omit notifications",
  { tags: [Features.Platform, Browsers.Fine] },
  async () => {
    const connection = connectKernel();
    cleanup.push(connection.close, () => connection.port.close());
    const ping = { jsonrpc: "2.0", method: "runtime.ping", params: { version: contractVersion, input: {} } };

    await expect(
      rawRequest(connection.port, [ping, { ...ping, id: 1 }, { ...ping, id: "1", method: "missing" }, false]),
    ).resolves.toEqual(
      expect.arrayContaining([
        { jsonrpc: "2.0", id: 1, result: "ready" },
        { jsonrpc: "2.0", id: "1", error: { code: -32_601, message: "UNKNOWN_METHOD" } },
        // oxlint-disable-next-line unicorn/no-null -- JSON-RPC requires an explicit null value.
        { jsonrpc: "2.0", id: null, error: { code: -32_600, message: "INVALID_REQUEST" } },
      ]),
    );

    await expect(rawRequest(connection.port, [])).resolves.toMatchObject({ error: { code: -32_600 } });

    await expect(
      rawRequest(
        connection.port,
        Array.from({ length: 17 }, () => ping),
      ),
    ).resolves.toMatchObject({ error: { code: -32_003 } });

    connection.port.postMessage([ping, ping]);

    await expect(rawRequest(connection.port, { ...ping, id: "after" })).resolves.toEqual({
      jsonrpc: "2.0",
      id: "after",
      result: "ready",
    });
  },
);

test("void operations use JSON null on the wire", { tags: [Features.Platform, Browsers.Fine] }, async () => {
  const { connection, sdk } = open();
  const input = { session: crypto.randomUUID() };

  await expect(
    rawRequest(connection.port, {
      jsonrpc: "2.0",
      id: "void",
      method: "language.disposeLocalSession",
      params: { version: contractVersion, input },
    }),
    // oxlint-disable-next-line unicorn/no-null -- JSON-RPC requires an explicit null value.
  ).resolves.toEqual({ jsonrpc: "2.0", id: "void", result: null });

  await expect(sdk.language.disposeLocalSession(input)).resolves.toBeUndefined();
});

test(
  "traces local handler causes by connection while keeping SDK errors safe",
  { tags: [Features.Platform, Browsers.Fine] },
  async () => {
    const log = vi.spyOn(console, "debug").mockImplementation(() => {});
    const debug = { level: "message" } as const;

    const failing = {
      ...createDefaultModules(),
      runtime: {
        ping() {
          throw new TypeError("private message");
        },
      },
    };

    try {
      const a = open(failing, 5000, { connection: 1, debug }, { connection: 1, debug });
      const b = open(undefined, 5000, { connection: 2, debug }, { connection: 2, debug });
      await expect(a.sdk.runtime.ping()).rejects.toMatchObject({ code: "INTERNAL_ERROR" });
      await expect(b.sdk.runtime.ping()).resolves.toBe("ready");

      expect(log).toHaveBeenCalledWith(
        "[rpc]",
        expect.objectContaining({ connection: 1, id: "1", realm: "Kernel", phase: "start" }),
      );

      expect(log).toHaveBeenCalledWith(
        "[rpc]",
        expect.objectContaining({ connection: 1, id: "1", realm: "Kernel", phase: "handler", cause: "TypeError" }),
      );

      expect(log).toHaveBeenCalledWith(
        "[rpc]",
        expect.objectContaining({ connection: 2, id: "1", realm: "Main", phase: "receive.response", outcome: "ok" }),
      );

      expect(JSON.stringify(log.mock.calls)).not.toContain("private message");
    } finally {
      log.mockRestore();
    }
  },
);

test(
  "SDK resolves overlapping calls by ID even when replies arrive in reverse order",
  { tags: [Features.Platform, Browsers.Fine] },
  async () => {
    const { port1, port2 } = new MessageChannel();
    const client = createClient(port1);
    cleanup.push(client.close, () => port2.close());
    const ids: string[] = [];

    port2.addEventListener("message", ({ data }: MessageEvent<{ id: string }>) => {
      ids.push(data.id);
      if (ids.length === 2) {
        port2.postMessage({ jsonrpc: "2.0", id: ids[1], result: "ready" });
        port2.postMessage({ jsonrpc: "2.0", id: ids[0], error: { code: -32_603, message: "INTERNAL_ERROR" } });
      }
    });

    port2.start();
    const results = await Promise.allSettled([client.sdk.runtime.ping(), client.sdk.runtime.ping()]);

    expect(results).toMatchObject([
      { status: "rejected", reason: { code: "INTERNAL_ERROR" } },
      { status: "fulfilled", value: "ready" },
    ]);
  },
);

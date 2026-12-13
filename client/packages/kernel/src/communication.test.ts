import { createClient, createContractClient, type OperationOptions } from "@taskmigo/sdk";
import { defineService, protocolVersion, runtimeContract } from "@taskmigo/protocol";
import { afterEach, expect, expectTypeOf, test } from "vitest";
import { connectKernel, connectContractKernel, defineServiceHandlers, type KernelHandlers } from "./index";

const cleanup: (() => void)[] = [];

afterEach(() => {
  for (const close of cleanup.splice(0)) {
    close();
  }
});

function open(handlers?: KernelHandlers, timeoutMs = 5000) {
  const connection = connectKernel(handlers);
  const sdk = createClient(connection.port, { timeoutMs });

  cleanup.push(connection.close, sdk.close);

  return { connection, sdk };
}

function rawRequest(port: MessagePort, data: unknown): Promise<unknown> {
  return new Promise((resolve) => {
    port.addEventListener("message", (event: MessageEvent<unknown>) => resolve(event.data), { once: true });
    port.start();
    port.postMessage(data);
  });
}

test("multiple consumers reuse the same SDK and native channel", async () => {
  const { sdk } = open();
  const tickets = () => sdk.runtime.ping();
  const people = () => sdk.runtime.ping();

  await expect(Promise.all([tickets(), people(), tickets()])).resolves.toEqual(["ready", "ready", "ready"]);
});

test("kernel validates request input, envelope, method and protocol version", async () => {
  const connection = connectKernel();

  cleanup.push(connection.close, () => connection.port.close());
  const request = { kind: "request", version: protocolVersion, id: "one", method: "runtime.ping", input: {} };

  await expect(rawRequest(connection.port, { ...request, input: { appId: "people" } })).resolves.toMatchObject({
    id: "one",
    ok: false,
    error: "INVALID_REQUEST",
  });

  await expect(rawRequest(connection.port, { ...request, appId: "people" })).resolves.toMatchObject({
    ok: false,
    error: "INVALID_REQUEST",
  });

  await expect(rawRequest(connection.port, { ...request, version: protocolVersion + 1 })).resolves.toMatchObject({
    ok: false,
    error: "UNSUPPORTED_VERSION",
  });

  await expect(rawRequest(connection.port, { ...request, method: "unregistered" })).resolves.toMatchObject({
    ok: false,
    error: "UNKNOWN_METHOD",
  });

  await expect(rawRequest(connection.port, request)).resolves.toMatchObject({
    id: "one",
    ok: true,
    result: "ready",
  });
});

test("kernel termination closes the shared SDK connection", async () => {
  const { connection, sdk } = open();

  const terminated = new Promise<void>((resolve) => {
    sdk.onTerminated(resolve);
  });

  connection.close();
  await terminated;
  await expect(sdk.runtime.ping()).rejects.toMatchObject({ code: "CLOSED" });
});

test("SDK validates response data received from its peer", async () => {
  const channel = new MessageChannel();
  const sdk = createClient(channel.port1);

  cleanup.push(() => channel.port2.close(), sdk.close);

  channel.port2.addEventListener("message", (event: MessageEvent<{ id: string }>) => {
    channel.port2.postMessage({
      kind: "response",
      version: protocolVersion,
      id: event.data.id,
      ok: true,
      result: "unexpected",
    });
  });

  channel.port2.start();

  await expect(sdk.runtime.ping()).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
});

test("a missing reply times out and local close rejects outstanding requests", async () => {
  const channel = new MessageChannel();
  const sdk = createClient(channel.port1, { timeoutMs: 50 });

  cleanup.push(() => channel.port2.close(), sdk.close);
  await expect(sdk.runtime.ping()).rejects.toMatchObject({ code: "TIMEOUT" });

  const pending = sdk.runtime.ping();
  const rejection = expect(pending).rejects.toMatchObject({ code: "CLOSED" });

  sdk.close();
  await rejection;
  await expect(sdk.runtime.ping()).rejects.toMatchObject({ code: "CLOSED" });
});

function deferredOperation() {
  const signals: AbortSignal[] = [];
  const finish: (() => void)[] = [];

  const handlers: KernelHandlers = {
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

test("pre-aborted requests never reach the Kernel", async () => {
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

test("cancel aborts only the matching running operation and ignores its late result", async () => {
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
});

test("timeout propagates cancellation to the running Kernel handler", async () => {
  const { handlers, signals, finish } = deferredOperation();
  const { sdk } = open(handlers, 250);
  const pending = sdk.runtime.ping();
  const rejection = expect(pending).rejects.toMatchObject({ code: "TIMEOUT" });

  await rejection;
  await expect.poll(() => signals[0]?.aborted).toBe(true);
  finish[0]?.();
});

test("aborting after success does not cancel another operation", async () => {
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
});

test.each(["sdk", "kernel"] as const)("%s closure aborts all active operations", async (owner) => {
  const { handlers, signals, finish } = deferredOperation();
  const { connection, sdk } = open(handlers);
  const first = sdk.runtime.ping();
  const second = sdk.runtime.ping();

  const rejection = Promise.all([
    expect(first).rejects.toMatchObject({ code: "CLOSED" }),
    expect(second).rejects.toMatchObject({ code: "CLOSED" }),
  ]);

  await expect.poll(() => signals.length).toBe(2);
  if (owner === "sdk") {
    sdk.close();
  } else {
    connection.close();
  }

  await rejection;
  await expect.poll(() => signals.every((signal) => signal.aborted)).toBe(true);
  finish[0]?.();
  finish[1]?.();
});

test("additional contracts derive SDK methods and typed handlers without transport changes", async () => {
  const ready = runtimeContract.ping.output;

  const echo = defineService({
    first: { input: ready.array(), output: ready },
    values: { output: ready.array() },
  });

  const definitions = { runtime: runtimeContract, echo };

  const handlers = {
    runtime: defineServiceHandlers(runtimeContract, { ping: () => "ready" }),
    echo: defineServiceHandlers(echo, {
      first: (input, { signal }) => {
        expectTypeOf(input).toEqualTypeOf<"ready"[]>();
        expectTypeOf(signal).toEqualTypeOf<AbortSignal>();

        return input[0] ?? "ready";
      },
      values: () => ["ready"],
    }),
  };

  const connection = connectContractKernel(definitions, handlers);
  const sdk = createContractClient(definitions, connection.port);

  cleanup.push(connection.close, sdk.close);

  expectTypeOf(sdk.echo.first).parameters.toEqualTypeOf<[input: "ready"[], options?: OperationOptions]>();
  expectTypeOf(sdk.echo.values).returns.toEqualTypeOf<Promise<"ready"[]>>();

  await expect(Promise.all([sdk.runtime.ping(), sdk.echo.first(["ready"]), sdk.echo.values()])).resolves.toEqual([
    "ready",
    "ready",
    ["ready"],
  ]);
});

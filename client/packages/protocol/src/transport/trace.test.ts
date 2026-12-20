import { afterEach, expect, test, vi } from "vitest";
import { createTrace, hostTrace } from "./worker";
import { wirePayload, isBoundedPayload } from "./limits";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test("tracing is opt-in and host configuration is bounded", () => {
  const log = vi.spyOn(console, "debug").mockImplementation(() => {});
  expect(createTrace(undefined, "Kernel", 1)).toBeUndefined();
  expect(createTrace({ level: "off" }, "Kernel", 1)).toBeUndefined();
  vi.stubGlobal("sessionStorage", { getItem: () => '{ "level":"verbose","method":"tickets.*" }' });
  expect(hostTrace()).toEqual({ level: "verbose", method: "tickets.*" });
  vi.stubGlobal("sessionStorage", { getItem: () => "{bad" });
  expect(hostTrace()).toBeUndefined();
  expect(log).not.toHaveBeenCalled();
});

test("filters contexts, levels and methods, sanitizes failures and contains logging exceptions", () => {
  const log = vi.spyOn(console, "debug").mockImplementation(() => {});
  const config = { level: "error", method: "tickets.*", contexts: ["Kernel"] } as const;
  expect(createTrace({ ...config, contexts: ["Kernel"] }, "Main", 1)).toBeUndefined();
  const trace = createTrace({ ...config, contexts: ["Kernel"] }, "Kernel", 2);
  trace?.("start", "tickets.get", "1");
  trace?.("handler", "users.get", "1", "failure");

  trace?.("http.validation", "tickets.get", "1", "failure", performance.now(), new TypeError("secret"), {
    cookie: "secret",
  });

  expect(log).toHaveBeenCalledTimes(1);

  expect(log).toHaveBeenCalledWith(
    "[rpc]",
    expect.objectContaining({ connection: 2, id: "1", phase: "http.validation", cause: "TypeError" }),
  );

  expect(JSON.stringify(log.mock.calls)).not.toContain("secret");

  log.mockImplementation(() => {
    throw new Error("console unavailable");
  });

  expect(() => trace?.("handler", "tickets.get", "2", "failure")).not.toThrow();
});

test("only the fixed ping result can appear in opt-in previews", () => {
  const log = vi.spyOn(console, "debug").mockImplementation(() => {});
  for (const preview of [false, true]) {
    const trace = createTrace({ level: "message", preview }, "Main", 1);
    trace?.("receive.response", "runtime.ping", "1", "ok", 0, undefined, "ready");
    expect(log).toHaveBeenLastCalledWith("[rpc]", expect.objectContaining({ preview: preview ? "ready" : undefined }));
    trace?.("receive.response", "runtime.ping", "1", "ok", 0, undefined, "secret".repeat(1000));
  }
  expect(JSON.stringify(log.mock.calls)).not.toContain("secret");
});

test("omits absent optional fields without mutating input and rejects non-JSON values", () => {
  const input = { nested: { missing: undefined, valid: false } };
  expect(wirePayload(input, 1024)).toStrictEqual({ nested: { valid: false } });
  expect(Object.hasOwn(input.nested, "missing")).toBe(true);
  expect(isBoundedPayload(input, 1024)).toBe(false);
  expect(wirePayload([undefined], 1024)).toBeUndefined();
  expect(wirePayload(Array.from({ length: 1 }), 1024)).toBeUndefined();
  expect(wirePayload(Number.NaN, 1024)).toBeUndefined();
});

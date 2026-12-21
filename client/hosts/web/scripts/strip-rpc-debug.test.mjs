import { expect, test } from "vitest";
import stripRpcDebug from "./strip-rpc-debug.cjs";

const header = 'import * as trace from "@taskmigo/protocol/debug";';

test("removes diagnostics and their arguments while preserving transport and local bindings", () => {
  const local = "function local(trace) { trace.event(message); }";

  const output = stripRpcDebug(`${header}
    const options = trace.config() ?? { id };
    trace.event(performance.now());
    transport.send(options);
    ${local}`);

  expect(output).not.toContain("protocol/debug");
  expect(output).not.toContain("performance.now");
  expect(output).toContain("(void 0) ?? { id }");
  expect(output).toContain("transport.send(options)");
  expect(output).toContain(local);
});

test("rejects unsupported diagnostics usage during the build", () => {
  expect(() => stripRpcDebug('import { event } from "@taskmigo/protocol/debug";')).toThrow(/namespace/);
  expect(() => stripRpcDebug(header + "const log = trace.event;")).toThrow(/direct/);
  expect(() => stripRpcDebug(header + "trace.event(trace.config());")).toThrow(/nest/);
});

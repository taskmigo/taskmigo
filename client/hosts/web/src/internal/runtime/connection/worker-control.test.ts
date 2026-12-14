import { expect, test } from "vitest";
import { isWorkerControlMessage } from "#/internal/runtime/connection/worker-control.ts";

test.each(["kernel.connect", "kernel.disconnect"])("accepts %s with a positive safe integer ID", (kind) => {
  expect(isWorkerControlMessage({ kind, id: 1 })).toBe(true);
});

test.each([
  undefined,
  "kernel.connect",
  {},
  { kind: "unknown", id: 1 },
  { kind: "kernel.connect", id: 0 },
  { kind: "kernel.disconnect", id: 1.5 },
  { kind: "kernel.connect", id: "1" },
])("rejects invalid control input %j", (value) => {
  expect(isWorkerControlMessage(value)).toBe(false);
});

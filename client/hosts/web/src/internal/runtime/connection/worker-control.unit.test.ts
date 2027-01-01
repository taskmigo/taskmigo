import { expect, test } from "vitest";
import { isKernelAttached, isWorkerControlMessage } from "#/internal/runtime/connection/worker-control.ts";
import { Features } from "../../../../../../test/tags";

test.each(["kernel.connect", "kernel.disconnect"])(
  "accepts %s with a positive safe integer ID",
  { tags: [Features.Authentication] },
  (kind) => {
    expect(isWorkerControlMessage({ jsonrpc: "2.0", method: kind, params: { id: 1 } })).toBe(true);
  },
);

test.each([
  undefined,
  "kernel.connect",
  {},
  { kind: "unknown", id: 1 },
  { jsonrpc: "2.0", method: "kernel.connect", params: { id: 0 } },
  { jsonrpc: "2.0", method: "kernel.disconnect", params: { id: 1.5 } },
  { jsonrpc: "2.0", method: "kernel.connect", params: { id: "1" } },
  { jsonrpc: "2.0", method: "kernel.connect", id: 1, params: { id: 1 } },
  { jsonrpc: "2.0", method: "kernel.connect", params: { id: 1, port: {} } },
])("rejects invalid control input %j", { tags: [Features.Authentication] }, (value) => {
  expect(isWorkerControlMessage(value)).toBe(false);
});

test("matches an attach notice to its own connection only", { tags: [Features.Authentication] }, () => {
  const notice = { jsonrpc: "2.0", method: "kernel.attached", params: { id: 2 } };

  expect(isKernelAttached(notice, 2)).toBe(true);
  expect(isKernelAttached(notice, 1)).toBe(false);
  expect(isKernelAttached({ ...notice, method: "kernel.connect" }, 2)).toBe(false);
});

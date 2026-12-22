import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { run } from "./cli.mjs";
import { spanLine } from "./otlp.mjs";
import { installRenderRecorder } from "./react-recorder.mjs";
import { parseRenderRecord, renderReport, renderSpans } from "./react-trace.mjs";

function commitFiber(recorder, root) {
  const lines = [];
  const original = console.debug;
  console.debug = (line) => lines.push(line);
  try {
    recorder.onCommitFiberRoot(1, { current: root });
  } finally {
    console.debug = original;
  }
  return lines.map(parseRenderRecord);
}

function fiber(name, { flags = 1, props = {}, previousProps = props, child = null, sibling = null, duration = 1 }) {
  const type = { [name]: () => null }[name];
  const alternate = { memoizedProps: previousProps, memoizedState: null, child: null };
  return {
    tag: 0,
    type,
    flags,
    memoizedProps: props,
    memoizedState: null,
    alternate,
    child,
    sibling,
    actualDuration: duration,
  };
}

test("records parent-only renders and skips bailed-out components", () => {
  globalThis.window = {};
  window.top = window;
  try {
    installRenderRecorder();
    const memo = fiber("Memo", { flags: 0, duration: 0 });
    const changed = fiber("Changed", { props: { value: 2 }, previousProps: { value: 1 }, sibling: memo });
    const stable = fiber("Stable", { sibling: changed });
    const root = { tag: 3, child: fiber("Parent", { child: stable, duration: 5 }), actualDuration: 5 };
    const [record] = commitFiber(window.__REACT_DEVTOOLS_GLOBAL_HOOK__, root);
    const byName = Object.fromEntries(record.components.map(([name, ...rest]) => [name, rest]));
    assert.deepEqual(byName.Stable, [1, 1, 1, { parent: 1 }, "Parent"]);
    assert.deepEqual(byName.Changed, [1, 0, 1, { "prop:value:number": 1 }, "Parent"]);
    assert.deepEqual(byName.Parent, [1, 1, 3, { parent: 1 }, ""]);
    assert.equal(byName.Memo, undefined);
  } finally {
    delete globalThis.window;
  }
});

test("turns commits into spans of the test trace and reports them through the CLI", () => {
  const record = parseRenderRecord(
    '[render] {"time":1000,"duration":4,"components":[["Menu|<x>",2,2,1.5,{"parent":2},"Shell"],["Shell",1,0,2,{"state":1},""]]}',
  );
  const spans = renderSpans([record], { traceId: "a".repeat(32), spanId: "b".repeat(16) });
  assert.equal(spans[0].parentSpanId, "b".repeat(16));
  assert.equal(spans[0].attributes["react.parent_only"], 2);

  const directory = mkdtempSync(join(tmpdir(), "react-trace-"));
  mkdirSync(join(directory, "telemetry"));
  writeFileSync(
    join(directory, "telemetry", "traces.browser.jsonl"),
    spans.map((span) => `${spanLine({ resource: { "service.name": "browser" }, span })}\n`).join(""),
  );
  writeFileSync(
    join(directory, "test-index.json"),
    JSON.stringify({ executions: [{ traceId: "a".repeat(32), title: "Ticket list" }] }),
  );
  let output = "";
  run(["renders", "--dir", directory], (text) => (output += text));
  assert.match(output, /\| Menu&#124;&lt;x&gt; \| Shell ×2 \| 2 \| 2 \| 1\.5 \| parent ×2 \|/);
  let detail = "";
  run(["renders", "--dir", directory, "--component", "Shell", "--test", "Ticket"], (text) => (detail += text));
  assert.deepEqual(JSON.parse(detail).executions, ["Ticket list"]);
  assert.deepEqual(JSON.parse(detail).reasons, { state: 1 });
  assert.match(output, /\| Ticket list \| 1 \| 4 \| 2 \|/);
});

test("reports missing evidence instead of a result", () => {
  assert.equal(parseRenderRecord("[render] not json"), undefined);
  assert.match(renderReport([]), /no conclusion/);
});

test("keeps every component of a large commit through the telemetry file", () => {
  const components = Array.from({ length: 300 }, (_, index) => [`Component${index}`, 1, 1, 0, { parent: 1 }, "Shell"]);
  const [span] = renderSpans([{ time: 1000, duration: 1, components }], {
    traceId: "a".repeat(32),
    spanId: "b".repeat(16),
  });
  const line = JSON.parse(spanLine({ resource: {}, span }));
  const attribute = line.resourceSpans[0].scopeSpans[0].spans[0].attributes.find(
    (item) => item.key === "react.components",
  );
  assert.equal(JSON.parse(attribute.value.stringValue).length, 300);
  assert.equal(span.attributes["react.components_omitted"], 0);
});

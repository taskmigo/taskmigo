import assert from "node:assert/strict";
import test from "node:test";

import { queryReport } from "./queries.mjs";

test("reports repeated statements of a request with the code that ran them", () => {
  const span = (spanId, parentSpanId, name, attributes = {}) => ({
    traceId: "t",
    spanId,
    parentSpanId,
    name,
    attributes,
  });
  const query = (spanId) => span(spanId, "r", "query", { "jdbc.query[0]": "select 1", "code.stacktrace": "a.B.c:1" });
  const [route] = queryReport([span("h", undefined, "http get /x"), span("r", "h", "phase"), query("1"), query("2")]);

  assert.equal(route.maxQueries, 2);
  assert.deepEqual(route.repeated, [{ count: 2, statement: "select 1", origins: ["a.B.c:1"] }]);
  assert.deepEqual(queryReport([span("h", undefined, "http get /x")], "other"), []);
});

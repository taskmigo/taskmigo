import assert from "node:assert/strict";
import test from "node:test";

import { createServer } from "@msw/serve";
import { http, HttpResponse } from "msw/http";

import { createApiHandlers } from "./handlers.mjs";
import { ticketList } from "./fixtures.ts";

test("actual OpenAPI source and deterministic workspace fixtures coexist", async () => {
  const handlers = await createApiHandlers();
  assert(handlers.length > 30, "Expected generated OpenAPI handlers as well as fixture overrides");
  const server = createServer(...handlers);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = "http://127.0.0.1:" + server.address().port;
  try {
    const response = await fetch(origin + "/api/v0/tickets");
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.data.length, 8);
    assert.equal(body.meta.pagination.offset.totalItems, 8);
    const filtered = await fetch(
      origin + "/api/v0/tickets?filterBy=" + encodeURIComponent('contains(object.title, "missing")'),
    );
    assert.deepEqual((await filtered.json()).data, []);
    assert.equal((await fetch(origin + "/api/v0/unregistered-fixture")).status, 404);
    const generated = await fetch(origin + "/api/v0/ticket-fields/00000000-0000-4000-8000-000000000001");
    assert.equal(generated.status, 200);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
  const empty = ticketList([], 1, 20, 0);
  const override = http.get("/api/v0/tickets", () => HttpResponse.json(empty));
  const overridden = createServer(...(await createApiHandlers([override])));
  await new Promise((resolve) => overridden.listen(0, "127.0.0.1", resolve));
  try {
    const response = await fetch("http://127.0.0.1:" + overridden.address().port + "/api/v0/tickets");
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), empty);
  } finally {
    await new Promise((resolve) => overridden.close(resolve));
  }
});

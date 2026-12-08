import assert from "node:assert/strict";
import test from "node:test";

import { createServer } from "@msw/serve";
import { http, HttpResponse } from "msw/http";

import { createApiHandlers } from "./handlers.mjs";

test("MSW Source serves the real OpenAPI 3.1 contract and supports scenario overrides", async () => {
  const handlers = await createApiHandlers();
  const server = createServer(...handlers);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = "http://127.0.0.1:" + server.address().port;
  let emptyResponse;
  try {
    const response = await fetch(origin + "/api/v0/tickets");
    assert.equal(response.status, 200);
    const body = await response.json();
    assert(Object.hasOwn(body, "data"));
    assert(Object.hasOwn(body, "meta"));
    emptyResponse = { ...body, data: [] };
    assert.equal((await fetch(origin + "/api/v0/unregistered-fixture")).status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
  const override = http.get("/api/v0/tickets", () => HttpResponse.json(emptyResponse));
  const overridden = createServer(...(await createApiHandlers([override])));
  await new Promise((resolve) => overridden.listen(0, "127.0.0.1", resolve));
  try {
    const response = await fetch("http://127.0.0.1:" + overridden.address().port + "/api/v0/tickets");
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), emptyResponse);
  } finally {
    await new Promise((resolve) => overridden.close(resolve));
  }
});

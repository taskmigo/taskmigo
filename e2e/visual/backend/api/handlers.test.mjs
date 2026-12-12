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
    const typeList = await (await fetch(origin + "/api/v0/ticket-types")).json();
    const [bug, requirement] = typeList.data;
    assert.notEqual(bug.color, requirement.color);
    assert.notEqual(bug.icon, requirement.icon);
    const endpoint = origin + "/api/v0/ticket-types/" + bug.id;
    const scope = { "x-taskmigo-visual-scenario": "scenario-a" };
    const otherScope = { "x-taskmigo-visual-scenario": "scenario-b" };
    const patchAppearance = (appearance, headers = scope) =>
      fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify(appearance),
      });
    assert.equal((await patchAppearance({ icon: "FLAG" }, {})).status, 400);
    try {
      const patched = await patchAppearance({ color: "oklch(0.6 0.15 160)" });
      assert.equal(patched.status, 200);
      const current = (await (await fetch(endpoint, { headers: scope })).json()).data;
      const other = (await (await fetch(endpoint, { headers: otherScope })).json()).data;
      const unscoped = (await (await fetch(endpoint)).json()).data;
      assert.deepEqual(other, bug);
      assert.deepEqual(unscoped, bug);
      const scopedList = (await (await fetch(origin + "/api/v0/ticket-types", { headers: scope })).json()).data;
      assert.equal(scopedList[0].color, current.color);
      const otherList = (await (await fetch(origin + "/api/v0/ticket-types", { headers: otherScope })).json()).data;
      assert.deepEqual(otherList[0], bug);
      assert.equal(current.color, "oklch(0.6 0.15 160)");
      assert.equal(current.icon, bug.icon);
      assert.equal(current.currentTemplate.id, bug.currentTemplate.id);
    } finally {
      await patchAppearance({ color: bug.color, icon: bug.icon });
    }
    const ticketEndpoint = origin + "/api/v0/tickets/" + body.data[0].id;
    const historicalScope = { "x-taskmigo-visual-scenario": "ticket-edit:scenario" };
    const ordinaryDetail = (await (await fetch(ticketEndpoint)).json()).data;
    const historicalDetail = (await (await fetch(ticketEndpoint, { headers: historicalScope })).json()).data;
    assert.equal(ordinaryDetail.template.id, ordinaryDetail.ticket.templateVersionId);
    assert.equal(historicalDetail.template.id, historicalDetail.ticket.templateVersionId);
    assert.notEqual(historicalDetail.template.id, ordinaryDetail.template.id);
    assert.equal(historicalDetail.ticket.customFields.legacyEstimate, 0);
    assert.equal(historicalDetail.ticket.customFields.legacyFlag, false);
    const historicalType = (await (await fetch(endpoint, { headers: historicalScope })).json()).data;
    assert.equal(historicalType.currentTemplate.version, 2);
    assert.equal(bug.currentTemplate.version, 1);
    const patch = await fetch(ticketEndpoint, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...historicalScope },
      body: JSON.stringify({ customFields: { legacyEstimate: null } }),
    });
    assert.equal(patch.status, 200);
    const after = (await (await fetch(ticketEndpoint, { headers: historicalScope })).json()).data;
    assert.equal(Object.hasOwn(after.ticket.customFields, "legacyEstimate"), false);
    assert.equal(after.ticket.customFields.legacyFlag, false);
    assert.deepEqual((await (await fetch(ticketEndpoint)).json()).data, ordinaryDetail);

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

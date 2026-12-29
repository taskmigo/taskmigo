import assert from "node:assert/strict";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import test from "node:test";

import { createServer } from "@msw/serve";
import { http, HttpResponse } from "msw/http";

import { createApiHandlers } from "./handlers.ts";
import type {
  EffectiveStatementItem,
  LanguageAnalysisRequest,
  RoleInfo,
  QueryLanguageSchema,
  UpdateTicketTypeRequest,
} from "#/generated/models.ts";
import { type Person, ticketList } from "./fixtures.ts";

type Server = ReturnType<typeof createServer>;

/** Starts the server on a free port and answers its origin. */
async function listen(server: Server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return "http://127.0.0.1:" + (server.address() as AddressInfo).port;
}

test("actual OpenAPI source and deterministic workspace fixtures coexist", async () => {
  const handlers = await createApiHandlers();
  assert(handlers.length > 30, "Expected generated OpenAPI handlers as well as fixture overrides");
  const server = createServer(...handlers);
  const origin = await listen(server);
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
    const patchAppearance = (appearance: UpdateTicketTypeRequest, headers: Record<string, string> = scope) =>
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
  const overriddenOrigin = await listen(overridden);
  try {
    const response = await fetch(overriddenOrigin + "/api/v0/tickets");
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), empty);
  } finally {
    await new Promise((resolve) => overridden.close(resolve));
  }
});

test("People fixtures filter, sort, scope mutations and never list the signed-in User", async () => {
  const server = createServer(...(await createApiHandlers()));
  const origin = await listen(server);
  const scope = { "x-taskmigo-visual-scenario": "people-a" };
  const users = async (query = "", headers = {}): Promise<Person[]> =>
    (await (await fetch(origin + "/api/v0/users" + query, { headers })).json()).data;
  try {
    const all = await users();
    assert.equal(all.length, 7);
    assert.equal(
      all.some((item) => item.username === "preview"),
      false,
    );
    const filter = (expression: string) => "?filterBy=" + encodeURIComponent(expression);
    assert.deepEqual(
      (await users(filter('contains(object.lastName, "lo") && object.status == "ACTIVE"'))).map(
        (item) => item.username,
      ),
      ["ada.lovelace"],
    );
    assert.deepEqual((await users("?sortBy=-username&sortBy=firstName")).map((item) => item.username).slice(0, 2), [
      "margaret.hamilton",
      "linus.torvalds",
    ]);
    const invalid = await fetch(
      origin + "/api/v0/users" + filter('contains(object.username, "fixture-invalid-search")'),
    );
    assert.equal(invalid.status, 400);

    const create = (headers: Record<string, string>) =>
      fetch(origin + "/api/v0/users", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({ username: "new.person", firstName: "New", lastName: "Person" }),
      });
    assert.equal((await create({})).status, 400);
    assert.equal((await create(scope)).status, 201);
    assert.equal((await create(scope)).status, 409);
    assert.equal((await users("", scope)).length, 8);
    assert.equal((await users()).length, 7);

    const ada = all.find((item) => item.username === "ada.lovelace")!;
    const removed = await fetch(origin + "/api/v0/users/" + ada.id, { method: "DELETE", headers: scope });
    assert.equal(removed.status, 200);
    assert.equal((await removed.json()).success, true);
    assert.equal((await users("", scope)).find((item) => item.id === ada.id)?.status, "RETAINED");
    assert.equal((await users()).find((item) => item.id === ada.id)?.status, "ACTIVE");

    const bob = all.find((item) => item.username !== "ada.lovelace")!;
    const patched = await fetch(origin + "/api/v0/users/" + bob.id, {
      method: "PATCH",
      headers: { ...scope, "content-type": "application/json" },
      body: JSON.stringify({ lastName: "King" }),
    });
    assert.equal(patched.status, 200);
    assert.equal((await users("", scope)).find((item) => item.id === bob.id)?.displayName, bob.firstName + " King");
    assert.equal((await users()).find((item) => item.id === bob.id)?.lastName, bob.lastName);
    assert.equal(
      (await fetch(origin + "/api/v0/users/" + ada.id, { method: "PATCH", headers: scope, body: "{}" })).status,
      404,
    );

    const detail = await (await fetch(origin + "/api/v0/users/" + ada.id)).json();
    assert.deepEqual(detail.data.emails, ["ada.lovelace@example.com"]);
    const statements = await (await fetch(origin + "/api/v0/users/" + ada.id + "/effective-statements")).json();
    const codes = (statements.data.statements as EffectiveStatementItem[]).map((item) => item.code);
    assert.equal(codes.length, 6);
    assert.deepEqual(codes, codes.toSorted());
    assert.equal((await fetch(origin + "/api/v0/users/00000000-0000-4000-8000-000000000999")).status, 404);

    const roles: RoleInfo[] = (
      await (
        await fetch(origin + "/api/v0/roles?filterBy=" + encodeURIComponent('contains(object.displayName, "dev")'))
      ).json()
    ).data;
    assert.deepEqual(
      roles.map((item) => item.code),
      ["DEVELOPER"],
    );

    const schema = (context: string) => fetch(origin + "/api/v0/language/schema?context=" + context);
    assert.equal((await schema("other.list")).status, 403);
    const { fields }: QueryLanguageSchema = (await (await schema("identity.users.list")).json()).data;
    const peopleFields = fields?.map((field) => field.path);
    assert.deepEqual(peopleFields, ["username", "firstName", "lastName", "displayName", "status"]);
    const analyze = async (source: string) =>
      (
        await (
          await fetch(origin + "/api/v0/language/analyze", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ context: "identity.users.list", source } satisfies LanguageAnalysisRequest),
          })
        ).json()
      ).data;
    assert.equal((await analyze("")).tree.label, "Always matches");
    const analysed = await analyze('object.status == "ACTIVE" && contains(object.username, "a")');
    assert.equal(analysed.valid, true);
    assert.equal(analysed.tree.children.length, 2);
    const typeError = (await analyze("object.status == 5")).diagnostics[0];
    assert.equal(typeError.category, "TypeError");
    // Columns are zero-based and must stay inside the line, or the editor shows the message unlocated.
    assert.deepEqual([typeError.span.startColumn, typeError.span.endColumn], [17, 18]);
    assert.equal((await analyze("object.status ==")).diagnostics[0].category, "SyntaxError");
  } finally {
    server.close();
  }
});

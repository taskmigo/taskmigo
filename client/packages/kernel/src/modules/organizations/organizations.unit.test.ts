import { createClient, withOrganization, withProject } from "@taskmigo/sdk";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { connectKernel } from "#/index.ts";
import manifest from "../../../../../../server/apps/web/src/main/resources/ui/ui-resources.json";
import { Features } from "../../../../../test/tags";

const cleanups: (() => void)[] = [];

beforeEach(() => vi.stubGlobal("location", new URL("https://taskmigo.test")));

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) {
    cleanup();
  }
  vi.unstubAllGlobals();
});

const id = "11111111-1111-4111-8111-111111111111";
const parentId = "22222222-2222-4222-8222-222222222222";
const organization = { id, key: "acme", name: "Acme", parentId, status: "ACTIVE" };

const administratorIds = ["33333333-3333-4333-8333-333333333333"];

const event = {
  id: "event",
  operation: "UPDATE",
  actor: { id: "jane", username: "jane", type: "USER" },
  occurredAt: "2026-12-26T02:00:00Z",
  changes: [{ field: "name", before: "Old", after: "Acme", sensitive: false }],
};

/** Answers every request with `respond` and keeps its method, path and body. */
function open(respond: (path: string, method: string) => unknown) {
  const requests: unknown[] = [];

  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async (request) => {
      if (!(request instanceof Request)) {
        throw new TypeError("Expected a native Request");
      }
      const url = new URL(request.url);
      const path = url.pathname.replace(/^.*\/v0/, "") + url.search;
      requests.push([request.method, path, request.body ? await request.json() : undefined]);
      const data = respond(path, request.method);

      return typeof data === "number"
        ? Response.json({ success: false }, { status: data })
        : Response.json({ success: true, data, meta: {} });
    }),
  );

  const kernel = connectKernel();
  const { sdk, close } = createClient(kernel.port);
  cleanups.push(close, kernel.close);

  return { sdk, requests };
}

test(
  "managing organizations uses only their own routes",
  {
    tags: [
      Features.Access,
      Features.Audit,
      Features.Organizations,
      Features.Search,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
    ],
    meta: {
      requirement: ["WORKSPACE-FR-0003", "WORKSPACE-FR-0004", "AUDIT-FR-0015"],
    },
  },
  async () => {
    const { sdk, requests } = open((path, method) => {
      if (path.includes("/history")) {
        return [event];
      }

      return path.endsWith("/organizations") && method === "GET" ? [organization] : organization;
    });

    const changed = { ok: true, value: { data: organization } };

    await expect(sdk.organizations.list()).resolves.toMatchObject({ ok: true, value: { data: [organization] } });
    await expect(sdk.organizations.available()).resolves.toMatchObject({ ok: true, value: { data: [organization] } });

    await expect(
      sdk.organizations.create({ key: "acme", name: "Acme", parentId, administratorIds }),
    ).resolves.toMatchObject(changed);

    await expect(sdk.organizations.rename({ id, name: "Acme" })).resolves.toMatchObject(changed);
    await expect(sdk.organizations.move({ id, parentId })).resolves.toMatchObject(changed);
    // oxlint-disable-next-line unicorn/no-null -- The contract uses null for a root.
    await expect(sdk.organizations.move({ id, parentId: null })).resolves.toMatchObject(changed);
    await expect(sdk.organizations.archive({ id })).resolves.toMatchObject(changed);
    await expect(sdk.organizations.restore({ id })).resolves.toMatchObject(changed);

    await expect(sdk.organizations.history({ id, page: 2, pageSize: 10 })).resolves.toMatchObject({
      ok: true,
      value: { data: [event] },
    });

    expect(requests).toEqual([
      ["GET", "/organizations", undefined],
      ["GET", "/me/organizations", undefined],
      ["POST", "/organizations", { key: "acme", name: "Acme", parentId, administratorIds }],
      ["PATCH", `/organizations/${id}`, { name: "Acme" }],
      ["PUT", `/organizations/${id}/parent`, { parentId }],
      // oxlint-disable-next-line unicorn/no-null -- The contract uses null for a root.
      ["PUT", `/organizations/${id}/parent`, { parentId: null }],
      ["POST", `/organizations/${id}/archive`, undefined],
      ["POST", `/organizations/${id}/restore`, undefined],
      ["GET", `/organizations/${id}/history?page=2&pageSize=10`, undefined],
    ]);
  },
);

test(
  "every request for work and access rules names the selected organization, and only in its address",
  {
    tags: [
      Features.Access,
      Features.Audit,
      Features.Organizations,
      Features.Search,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
    ],
    meta: {
      testcase: ["ACCESS-TC-0170:RjWeF-Ll"],
      requirement: ["WORKSPACE-FR-0005", "AUTHORIZATION-FR-0018"],
    },
  },
  async () => {
    const { sdk, requests } = open(() => 403);
    const scoped = withOrganization(sdk, id, () => {});
    const labels = { en: "Hours" };
    const discussion = { ticketId: "one", discussionId: "topic" };
    const page = { page: 1, pageSize: 20 };
    const creation = { ticketTypeId: "type", expectedTemplateVersionId: "v1", title: "T", status: "OPEN" };

    await Promise.all([
      scoped.tickets.list(page),
      scoped.tickets.get({ id: "one" }),
      scoped.tickets.create({ ...creation, customFields: {} }),
      scoped.tickets.update({ id: "one", patch: { title: "New" } }),
      scoped.tickets.history({ id: "one", ...page }),
      scoped.ticketTypes.list({}),
      scoped.ticketTypes.get({ id: "type" }),
      scoped.ticketTypes.create({ key: "bug", name: "Bug", fields: [] }),
      scoped.ticketTypes.update({ id: "type", patch: { name: "New" } }),
      scoped.ticketTypes.listTemplates({ id: "type" }),
      scoped.ticketTypes.getTemplate({ id: "type", templateVersionId: "v1" }),
      scoped.ticketTypes.createTemplate({ id: "type", expectedTemplateVersionId: "v1", fields: [] }),
      scoped.ticketFields.list({}),
      scoped.ticketFields.get({ id: "field" }),
      scoped.ticketFields.create({ key: "hours", labels, dataType: "NUMBER" }),
      scoped.ticketFields.updateLabels({ id: "field", labels }),
      scoped.ticketFields.archive({ id: "field" }),
      scoped.ticketDiscussions.list({ ticketId: "one", ...page, order: "desc" }),
      scoped.ticketDiscussions.get(discussion),
      scoped.ticketDiscussions.listComments({ ...discussion, ...page, order: "asc" }),
      scoped.ticketDiscussions.create({ ticketId: "one", title: "Topic", description: "Text" }),
      scoped.ticketDiscussions.addComment({ ...discussion, body: "Me too" }),
      scoped.ticketDiscussions.editComment({ commentId: "comment", body: "Me three", version: 0 }),
      scoped.ticketDiscussions.deleteComment({ commentId: "comment" }),
      scoped.ticketDiscussions.restoreComment({ commentId: "comment" }),
      scoped.ticketDiscussions.listRevisions({ ...discussion, commentId: "comment" }),
      scoped.groups.list(page),
      scoped.groups.get({ id: parentId }),
      scoped.groups.create({ code: "team", displayName: "Team" }),
      scoped.groups.update({ id: parentId, displayName: "Team" }),
      scoped.groups.delete({ id: parentId }),
      scoped.roles.list(page),
      scoped.roles.get({ id: parentId }),
      scoped.roles.create({ code: "reader", displayName: "Reader" }),
      scoped.roles.update({ id: parentId, displayName: "Reader" }),
      scoped.roles.delete({ id: parentId }),
      scoped.statements.list(page),
      scoped.statements.create({
        code: "ticket_read",
        effect: "allow",
        scope: "request",
        target: { api: { method: "GET", path: "/api/v0/tickets" } },
        policy: "return true;",
      }),
      // Even another selection cannot leave the Organization.
      scoped.grants.list({ ...page, accessScope: { organizationId: parentId } }),
      scoped.grants.get({ userId: parentId, accessScope: { organizationId: parentId } }),
      scoped.grants.update({ userId: parentId, roleIds: [], accessScope: { organizationId: parentId } }),
      scoped.language.schema({ context: "tickets.list" }),
      scoped.language.analyze({ context: "tickets.list", source: "true" }),
    ]);

    expect(requests).toHaveLength(43);
    for (const [method, path, body] of requests as [string, string, unknown][]) {
      expect(new URL(path, location.href).searchParams.getAll("organizationId"), `${method} ${path}`).toEqual([id]);
      expect(JSON.stringify(body) ?? "").not.toContain(id);
    }
  },
);

test(
  "every request for the work of a project names it and its organization, and only in its address",
  {
    tags: [
      Features.Access,
      Features.Audit,
      Features.Organizations,
      Features.Search,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
    ],
    meta: { testcase: ["WORKSPACE-TC-0275:L27EB1Ho"], requirement: ["WORKSPACE-FR-0001"] },
  },
  async () => {
    const { sdk, requests } = open(() => 403);
    // On a page of a Project, its selection wraps that of the Organization.

    const scoped = withProject(
      withOrganization(sdk, id, () => {}),
      id,
      parentId,
      () => {},
    );

    const labels = { en: "Hours" };
    const discussion = { ticketId: "one", discussionId: "topic" };
    const page = { page: 1, pageSize: 20 };
    const creation = { ticketTypeId: "type", expectedTemplateVersionId: "v1", title: "T", status: "OPEN" };

    await Promise.all([
      scoped.tickets.list(page),
      scoped.tickets.get({ id: "one" }),
      scoped.tickets.create({ ...creation, customFields: {} }),
      scoped.tickets.update({ id: "one", patch: { title: "New" } }),
      scoped.tickets.history({ id: "one", ...page }),
      scoped.ticketTypes.list({}),
      scoped.ticketTypes.get({ id: "type" }),
      scoped.ticketTypes.create({ key: "bug", name: "Bug", fields: [] }),
      scoped.ticketTypes.update({ id: "type", patch: { name: "New" } }),
      scoped.ticketTypes.listTemplates({ id: "type" }),
      scoped.ticketTypes.getTemplate({ id: "type", templateVersionId: "v1" }),
      scoped.ticketTypes.createTemplate({ id: "type", expectedTemplateVersionId: "v1", fields: [] }),
      scoped.ticketFields.list({}),
      scoped.ticketFields.get({ id: "field" }),
      scoped.ticketFields.create({ key: "hours", labels, dataType: "NUMBER" }),
      scoped.ticketFields.updateLabels({ id: "field", labels }),
      scoped.ticketFields.archive({ id: "field" }),
      scoped.ticketDiscussions.list({ ticketId: "one", ...page, order: "desc" }),
      scoped.ticketDiscussions.get(discussion),
      scoped.ticketDiscussions.listComments({ ...discussion, ...page, order: "asc" }),
      scoped.ticketDiscussions.create({ ticketId: "one", title: "Topic", description: "Text" }),
      scoped.ticketDiscussions.addComment({ ...discussion, body: "Me too" }),
      scoped.ticketDiscussions.editComment({ commentId: "comment", body: "Me three", version: 0 }),
      scoped.ticketDiscussions.deleteComment({ commentId: "comment" }),
      scoped.ticketDiscussions.restoreComment({ commentId: "comment" }),
      scoped.ticketDiscussions.listRevisions({ ...discussion, commentId: "comment" }),
      scoped.language.schema({ context: "tickets.list" }),
      scoped.language.analyze({ context: "tickets.list", source: "true" }),
    ]);

    expect(requests).toHaveLength(28);
    for (const [method, path, body] of requests as [string, string, unknown][]) {
      const query = new URL(path, location.href).searchParams;
      expect(query.getAll("organizationId"), `${method} ${path}`).toEqual([id]);
      expect(query.getAll("projectId"), `${method} ${path}`).toEqual([parentId]);
      expect(JSON.stringify(body) ?? "").not.toContain(parentId);
    }
  },
);

test(
  "every part that the server lists for an organization, those of its work included, reaches the screens",
  {
    tags: [
      Features.Access,
      Features.Audit,
      Features.Organizations,
      Features.Search,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
    ],
    meta: { testcase: ["ACCESS-TC-0268:-kxkTOeB"], requirement: ["AUTHORIZATION-FR-0021", "AUTHORIZATION-UI-0006"] },
  },
  async () => {
    // The server lists these contexts for an Organization. The manifest is the one that it serves.
    const listed = manifest.resources.filter(({ context }) => context === "organization" || context === "work");
    const { sdk } = open(() => ({ manifestVersion: manifest.version, resources: listed, families: manifest.families }));

    const result = await sdk.uiAccess.resources({ organizationId: id });

    expect(listed.map(({ context }) => context)).toContain("work");
    expect(result).toMatchObject({ ok: true });
    expect(result.ok && result.value.data.resources.map((part) => part.id)).toEqual(listed.map((part) => part.id));
  },
);

test(
  "without a selection no request names an organization, and shared services never do",
  {
    tags: [
      Features.Access,
      Features.Audit,
      Features.Organizations,
      Features.Search,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
    ],
    meta: { requirement: ["WORKSPACE-FR-0005"] },
  },
  async () => {
    const { sdk, requests } = open(() => 403);

    await sdk.tickets.list({ page: 1, pageSize: 20 });
    const scoped = withOrganization(sdk, id, () => {});
    await scoped.accountSettings.get();
    await scoped.users.list({ page: 1, pageSize: 20 });
    await scoped.organizations.available();

    expect(JSON.stringify(requests)).not.toContain("organizationId");
  },
);

test(
  "a change that an archived organization refuses is reported once and still returned",
  {
    tags: [
      Features.Access,
      Features.Audit,
      Features.Organizations,
      Features.Search,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
    ],
    meta: { requirement: ["WORKSPACE-UI-0010"] },
  },
  async () => {
    const answers = [409, 403, 403, 409];
    const { sdk } = open(() => answers.shift());
    const onRefusal = vi.fn();
    const scoped = withOrganization(sdk, id, onRefusal);

    await expect(scoped.tickets.update({ id: "one", patch: { title: "New" } })).resolves.toMatchObject({
      ok: false,
      status: 409,
    });

    await expect(scoped.tickets.get({ id: "one" })).resolves.toMatchObject({ ok: false, status: 403 });

    expect(onRefusal).toHaveBeenCalledTimes(1);

    await expect(scoped.groups.delete({ id: parentId })).resolves.toMatchObject({ ok: false, status: 403 });
    await expect(scoped.groups.delete({ id: parentId })).resolves.toMatchObject({ ok: false, status: 409 });

    expect(onRefusal).toHaveBeenCalledTimes(2);
  },
);

import { http, HttpResponse } from "msw/http";
import { groups, pageOf, people, roles, success, ticketList, tickets, types } from "./fixtures.ts";

const json = HttpResponse.json;

function filterTickets(query) {
  const filter = query.get("filterBy") ?? "";
  const title = filter.match(/contains\(object\.title, ("(?:[^"\\]|\\.)*")\)/)?.[1];
  const status = filter.match(/object\.status == ("(?:[^"\\]|\\.)*")/)?.[1];
  const type = query.get("ticketTypeId");
  if (title && JSON.parse(title) === "fixture-service-unavailable") {
    return json({ error: "Fixture service unavailable" }, { status: 503 });
  }
  const result = tickets.filter(
    (item) =>
      (!title || item.title.toLowerCase().includes(JSON.parse(title).toLowerCase())) &&
      (!status || item.status === JSON.parse(status)) &&
      (!type || item.ticketTypeId === type),
  );
  const sort = query.get("sortBy");
  if (sort === "title") result.sort((a, b) => a.title.localeCompare(b.title));
  if (sort === "updatedAt") result.sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));
  const page = Number(query.get("page") ?? "1");
  const pageSize = Number(query.get("pageSize") ?? "20");
  return json(ticketList(result.slice((page - 1) * pageSize, page * pageSize), page, pageSize, result.length));
}

export function createWorkspaceHandlers() {
  const scopedTypes = new Map();
  const scopeOf = (request) => request.headers.get("x-taskmigo-visual-scenario");
  const typesFor = (request) => scopedTypes.get(scopeOf(request)) ?? types;

  return [
    http.get("/api/v0/tickets", ({ request }) => filterTickets(new URL(request.url).searchParams)),
    http.get("/api/v0/ticket-types", ({ request }) => json(success(typesFor(request)))),
    http.get("/api/v0/ticket-types/:id", ({ params, request }) => {
      const type = typesFor(request).find((item) => item.id === params.id);
      return type ? json(success(type)) : json({ error: "Not found" }, { status: 404 });
    }),
    http.patch("/api/v0/ticket-types/:id", async ({ params, request }) => {
      const scope = scopeOf(request);
      if (!scope) {
        return json({ error: "Visual scenario scope required for mutation" }, { status: 400 });
      }
      const current = typesFor(request);
      const type = current.find((item) => item.id === params.id);
      if (!type) {
        return json({ error: "Not found" }, { status: 404 });
      }
      const appearance = await request.json();
      const updated = {
        ...type,
        color: appearance.color ?? type.color,
        icon: appearance.icon ?? type.icon,
      };
      scopedTypes.set(
        scope,
        current.map((item) => (item.id === params.id ? updated : item)),
      );
      return json(success(updated));
    }),
    http.get("/api/v0/ticket-fields", () => json(success([]))),
    http.get("/api/v0/users", ({ request }) => json(pageOf(people, new URL(request.url).searchParams))),
    http.get("/api/v0/groups", ({ request }) => json(pageOf(groups, new URL(request.url).searchParams))),
    http.get("/api/v0/roles", ({ request }) => json(pageOf(roles, new URL(request.url).searchParams))),
    http.get("/api/v0/statements", ({ request }) => json(pageOf([], new URL(request.url).searchParams))),
    http.get("/api/v0/configuration", () => json(success({ retention: { user: "P90D" } }))),
    http.get("/api/v0/audit/user/logs", ({ request }) => json(pageOf([], new URL(request.url).searchParams))),
    http.get("/api/v0/ticket-types/:id/templates", ({ params, request }) => {
      const template = typesFor(request).find((type) => type.id === params.id)?.currentTemplate;
      return json(success(template ? [template] : []));
    }),
    http.get("/api/v0/tickets/:id", ({ params, request }) => {
      const ticket = tickets.find((item) => item.id === params.id);
      const template = typesFor(request).find((item) => item.id === ticket?.ticketTypeId)?.currentTemplate;
      return ticket && template ? json(success({ ticket, template })) : json({ error: "Not found" }, { status: 404 });
    }),
  ];
}

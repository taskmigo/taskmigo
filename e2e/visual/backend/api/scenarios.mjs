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

export const workspaceHandlers = [
  http.get("/api/v0/tickets", ({ request }) => filterTickets(new URL(request.url).searchParams)),
  http.get("/api/v0/ticket-types", () => json(success(types))),
  http.get("/api/v0/ticket-types/:id", ({ params }) => {
    const type = types.find((item) => item.id === params.id);
    return type ? json(success(type)) : json({ error: "Not found" }, { status: 404 });
  }),
  http.patch("/api/v0/ticket-types/:id", async ({ params, request }) => {
    const index = types.findIndex((item) => item.id === params.id);
    const type = types[index];
    if (!type) {
      return json({ error: "Not found" }, { status: 404 });
    }
    const appearance = await request.json();
    const updated = {
      ...type,
      color: appearance.color ?? type.color,
      icon: appearance.icon ?? type.icon,
    };
    types[index] = updated;
    return json(success(updated));
  }),
  http.get("/api/v0/ticket-fields", () => json(success([]))),
  http.get("/api/v0/users", ({ request }) => json(pageOf(people, new URL(request.url).searchParams))),
  http.get("/api/v0/groups", ({ request }) => json(pageOf(groups, new URL(request.url).searchParams))),
  http.get("/api/v0/roles", ({ request }) => json(pageOf(roles, new URL(request.url).searchParams))),
  http.get("/api/v0/statements", ({ request }) => json(pageOf([], new URL(request.url).searchParams))),
  http.get("/api/v0/configuration", () => json(success({ retention: { user: "P90D" } }))),
  http.get("/api/v0/audit/user/logs", ({ request }) => json(pageOf([], new URL(request.url).searchParams))),
  http.get("/api/v0/ticket-types/:id/templates", ({ params }) => {
    const template = types.find((type) => type.id === params.id)?.currentTemplate;
    return json(success(template ? [template] : []));
  }),
  http.get("/api/v0/tickets/:id", ({ params }) => {
    const ticket = tickets.find((item) => item.id === params.id);
    const template = types.find((item) => item.id === ticket?.ticketTypeId)?.currentTemplate;
    return ticket && template ? json(success({ ticket, template })) : json({ error: "Not found" }, { status: 404 });
  }),
];

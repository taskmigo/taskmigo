import { createClient } from "@taskmigo/sdk";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { connectKernel } from "#/index.ts";
import { Features } from "../../../../../test/tags";

const cleanups: (() => void)[] = [];

beforeEach(() => vi.stubGlobal("location", new URL("https://taskmigo.test")));

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) {
    cleanup();
  }
  vi.unstubAllGlobals();
});

function open() {
  const kernel = connectKernel();
  const client = createClient(kernel.port);

  cleanups.push(client.close, kernel.close);

  return client.sdk;
}

const ticket = {
  id: "ticket-one",
  ticketTypeId: "type-one",
  templateVersionId: "template-old",
  title: "Historical ticket",
  status: "Open",
  updatedAt: "2026-12-14T00:00:00Z",
  customFields: { description: "Historical content", estimate: 3 },
};

const template = {
  id: "template-old",
  fields: [{ key: "description", labels: { en: "Description" }, dataType: "STRING", required: false }],
};

const type = {
  id: "type-one",
  name: "Task",
  key: "TASK",
  status: "ACTIVE",
  currentTemplate: { ...template, id: "template-new" },
  color: "oklch(0.55 0 0)",
  icon: "TICKET",
};

test(
  "Ticket filters, historical Templates and mutation payloads cross the typed channel",
  { tags: [Features.Audit, Features.TicketTypes, Features.Tickets] },
  async () => {
    const bodies: unknown[] = [];

    const fetcher = vi.fn<typeof fetch>(async (request) => {
      if (!(request instanceof Request)) {
        throw new TypeError("Expected a native Request");
      }
      if (request.body) {
        bodies.push(await request.json());
      }
      const path = new URL(request.url).pathname;
      let data: unknown = [ticket];
      if (request.method === "POST") {
        data = { id: ticket.id };
      } else if (request.method === "PATCH") {
        data = ticket;
      } else if (path.endsWith("/ticket-one")) {
        data = { ticket, template };
      }

      return Response.json({ success: true, data, meta: {} });
    });

    vi.stubGlobal("fetch", fetcher);
    const sdk = open();

    const input = {
      page: 2,
      pageSize: 20,
      sortBy: "title",
      search: 'quoted "value"',
      status: "Open",
      ticketTypeId: "type-one",
    } as const;

    await expect(sdk.tickets.list(input)).resolves.toMatchObject({
      ok: true,
      value: { data: [{ id: ticket.id, title: ticket.title, ticketTypeId: ticket.ticketTypeId }] },
    });

    await expect(sdk.tickets.get({ id: ticket.id })).resolves.toMatchObject({
      ok: true,
      value: { data: { ticket, template } },
    });

    const create = {
      title: ticket.title,
      status: ticket.status,
      ticketTypeId: ticket.ticketTypeId,
      expectedTemplateVersionId: "template-new",
      customFields: { description: "New content", estimate: 3 },
    };

    await expect(sdk.tickets.create(create)).resolves.toEqual({
      ok: true,
      value: { success: true, data: { id: ticket.id }, meta: {} },
    });

    // The PATCH contract uses null to clear a stored field.
    // oxlint-disable-next-line unicorn/no-null
    const patch = { customFields: { estimate: null } };
    await expect(sdk.tickets.update({ id: ticket.id, patch })).resolves.toMatchObject({ ok: true });
    expect(bodies).toEqual([create, patch]);

    const requests = fetcher.mock.calls.map(([request]) => {
      if (!(request instanceof Request)) {
        throw new TypeError("Expected a native Request");
      }

      return request;
    });

    const list = requests[0];
    expect(list).toBeDefined();
    if (!list) {
      throw new Error("Missing list request");
    }
    const parameters = new URL(list.url).searchParams;
    expect(parameters.get("page")).toBe("2");
    expect(parameters.get("pageSize")).toBe("20");
    expect(parameters.get("sortBy")).toBe("title");
    expect(parameters.get("ticketTypeId")).toBe("type-one");

    expect(parameters.get("filterBy")).toBe(
      `contains(object.title, ${JSON.stringify(input.search)}) && object.status == "Open"`,
    );

    expect(requests.map((request) => [request.method, new URL(request.url).pathname])).toEqual([
      ["GET", "/api/bff/v0/tickets"],
      ["GET", "/api/bff/v0/tickets/ticket-one"],
      ["POST", "/api/bff/v0/tickets"],
      ["PATCH", "/api/bff/v0/tickets/ticket-one"],
    ]);
  },
);

test(
  "Type settings and appearance use existing typed endpoints",
  { tags: [Features.Audit, Features.TicketTypes, Features.Tickets] },
  async () => {
    const bodies: unknown[] = [];

    const fetcher = vi.fn<typeof fetch>(async (request) => {
      if (!(request instanceof Request)) {
        throw new TypeError("Expected a native Request");
      }
      if (request.body) {
        bodies.push(await request.json());
      }
      const list = request.method === "GET" && new URL(request.url).pathname.endsWith("/ticket-types");

      return Response.json({ success: true, data: list ? [type] : type, meta: {} });
    });

    vi.stubGlobal("fetch", fetcher);
    const sdk = open();

    await expect(sdk.ticketTypes.list({})).resolves.toMatchObject({ ok: true, value: { data: [type] } });
    await expect(sdk.ticketTypes.get({ id: type.id })).resolves.toMatchObject({ ok: true, value: { data: type } });
    const create = { key: "TASK", name: "Task", fields: [{ fieldId: "field-one", required: false }] };
    const patch = { color: "oklch(0.55 0 0)", icon: "BUG" } as const;
    await expect(sdk.ticketTypes.create(create)).resolves.toMatchObject({ ok: true });
    await expect(sdk.ticketTypes.update({ id: type.id, patch })).resolves.toMatchObject({ ok: true });
    expect(bodies).toEqual([create, patch]);

    expect(
      fetcher.mock.calls.map(([request]) => {
        if (!(request instanceof Request)) {
          throw new TypeError("Expected a native Request");
        }

        return [request.method, new URL(request.url).pathname];
      }),
    ).toEqual([
      ["GET", "/api/bff/v0/ticket-types"],
      ["GET", "/api/bff/v0/ticket-types/type-one"],
      ["POST", "/api/bff/v0/ticket-types"],
      ["PATCH", "/api/bff/v0/ticket-types/type-one"],
    ]);
  },
);

test(
  "invalid IDs are rejected before HTTP and conflicts preserve their status",
  { tags: [Features.Audit, Features.TicketTypes, Features.Tickets] },
  async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({}, { status: 409 }));
    vi.stubGlobal("fetch", fetcher);
    const sdk = open();

    await expect(sdk.tickets.get({ id: ".." })).rejects.toMatchObject({ code: "INVALID_REQUEST" });
    expect(fetcher).not.toHaveBeenCalled();

    await expect(sdk.tickets.update({ id: ticket.id, patch: { title: "Other" } })).resolves.toEqual({
      ok: false,
      status: 409,
    });
  },
);

test(
  "list projections keep large descriptions out of the RPC payload",
  { tags: [Features.Audit, Features.TicketTypes, Features.Tickets] },
  async () => {
    const rows = Array.from({ length: 20 }, (_, index) => ({
      ...ticket,
      id: "ticket-" + index,
      customFields: { description: "x".repeat(20_000) },
    }));

    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>().mockResolvedValue(Response.json({ success: true, data: rows, meta: {} })),
    );

    const sdk = open();
    const result = await sdk.tickets.list({ page: 1, pageSize: 20 });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.data).toHaveLength(20);
      expect(result.value.data[0]).not.toHaveProperty("customFields");
    }
  },
);

test(
  "Template history uses a typed Ticket Type operation",
  { tags: [Features.Audit, Features.TicketTypes, Features.Tickets] },
  async () => {
    const row = { id: "template-old", version: 1, status: "SUPERSEDED", activatedAt: "2026-12-14T00:00:00Z" };
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ success: true, data: [row], meta: {} }));
    vi.stubGlobal("fetch", fetcher);
    const sdk = open();

    await expect(sdk.ticketTypes.listTemplates({ id: type.id })).resolves.toMatchObject({
      ok: true,
      value: { data: [row] },
    });

    const request = fetcher.mock.calls[0]?.[0];
    expect(request).toBeInstanceOf(Request);
    if (!(request instanceof Request)) {
      throw new TypeError("Expected a native Request");
    }
    expect(new URL(request.url).pathname).toBe("/api/bff/v0/ticket-types/type-one/templates");
  },
);

test(
  "Template detail and activation are explicit typed SDK operations",
  { tags: [Features.Audit, Features.TicketTypes, Features.Tickets] },
  () => {
    const sdk = open();

    expect(sdk.ticketTypes).toHaveProperty("getTemplate", expect.any(Function));
    expect(sdk.ticketTypes).toHaveProperty("createTemplate", expect.any(Function));
  },
);

test(
  "Template inspection preserves field identity and activation sends the expected version and complete field rules",
  { tags: [Features.Audit, Features.TicketTypes, Features.Tickets] },
  async () => {
    const version = {
      id: "template-new",
      version: 2,
      status: "ACTIVE",
      activatedAt: "2026-12-14T00:00:00Z",
      fields: [
        {
          fieldId: "field-one",
          key: "description",
          labels: { en: "Details", vi: "Chi tiết" },
          dataType: "STRING",
          required: true,
          constraints: { minLength: 2, maxLength: 40 },
        },
        {
          fieldId: "field-two",
          key: "components",
          labels: { en: "Components" },
          dataType: "ENUM",
          required: false,
          constraints: { multiple: true, options: [{ key: "web", labels: { en: "Web", vi: "Trang web" } }] },
        },
      ],
    };

    const requests: { method: string; path: string; body?: unknown }[] = [];

    const fetcher = vi.fn<typeof fetch>(async (request) => {
      if (!(request instanceof Request)) {
        throw new TypeError("Expected a native Request");
      }

      requests.push({
        method: request.method,
        path: new URL(request.url).pathname,
        ...(request.body ? { body: await request.json() } : {}),
      });

      return Response.json({ success: true, data: version, meta: {} });
    });

    vi.stubGlobal("fetch", fetcher);
    const sdk = open();

    const fields = [
      {
        fieldId: "field-one",
        labels: { en: "Details", vi: "Chi tiết" },
        required: true,
        constraints: { minLength: 2, maxLength: 40 },
      },
      {
        fieldId: "field-two",
        labels: { en: "Components" },
        required: false,
        constraints: {
          multiple: true,
          options: [{ key: "web", labels: { en: "Web", vi: "Trang web" }, reuse: true as const }],
        },
      },
    ];

    await expect(sdk.ticketTypes.getTemplate({ id: type.id, templateVersionId: version.id })).resolves.toMatchObject({
      ok: true,
      value: { data: version },
    });

    await expect(
      sdk.ticketTypes.createTemplate({ id: type.id, expectedTemplateVersionId: "template-old", fields }),
    ).resolves.toMatchObject({ ok: true, value: { data: version } });

    expect(requests).toEqual([
      { method: "GET", path: "/api/bff/v0/ticket-types/type-one/templates/template-new" },
      {
        method: "POST",
        path: "/api/bff/v0/ticket-types/type-one/templates",
        body: { expectedTemplateVersionId: "template-old", fields },
      },
    ]);

    await expect(sdk.ticketTypes.getTemplate({ id: type.id, templateVersionId: ".." })).rejects.toMatchObject({
      code: "INVALID_REQUEST",
    });

    expect(fetcher).toHaveBeenCalledTimes(2);
  },
);

test(
  "stale Template activation preserves the conflict status without retry",
  { tags: [Features.Audit, Features.TicketTypes, Features.Tickets] },
  async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({}, { status: 409 }));
    vi.stubGlobal("fetch", fetcher);
    const sdk = open();

    await expect(
      sdk.ticketTypes.createTemplate({ id: type.id, expectedTemplateVersionId: "template-old", fields: [] }),
    ).resolves.toEqual({ ok: false, status: 409 });

    expect(fetcher).toHaveBeenCalledTimes(1);
  },
);

test(
  "preserves nested expression source separately from quick filters",
  { tags: [Features.Audit, Features.TicketTypes, Features.Tickets] },
  async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ success: true, data: [], meta: {} }));
    vi.stubGlobal("fetch", fetcher);
    const sdk = open();
    const expression = String.raw`object.score >= 0 || (object.flag == false && object.description == "a\" || true") // final`;

    await expect(
      sdk.tickets.list({
        page: 2,
        pageSize: 20,
        ticketTypeId: "type-one",
        search: "quoted",
        status: "Open",
        expression,
        sorts: [
          { field: "score", direction: "desc" },
          { field: "title", direction: "asc" },
        ],
      }),
    ).resolves.toMatchObject({ ok: true });

    const request = fetcher.mock.calls[0]?.[0];
    if (!(request instanceof Request)) {
      throw new TypeError("Expected a native Request");
    }

    const parameters = new URL(request.url).searchParams;
    expect(parameters.getAll("sortBy")).toEqual(["-score", "title"]);
    expect(parameters.get("ticketTypeId")).toBe("type-one");
    expect(parameters.get("page")).toBe("2");

    expect(parameters.get("filterBy")).toBe(expression);
    expect(parameters.get("quickFilterBy")).toBe('contains(object.title, "quoted") && object.status == "Open"');
  },
);

test(
  "rejects ambiguous sorting before sending HTTP",
  { tags: [Features.Audit, Features.TicketTypes, Features.Tickets] },
  async () => {
    const fetcher = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetcher);
    const sdk = open();
    const page = { page: 1, pageSize: 20 };

    await expect(
      sdk.tickets.list({
        ...page,
        sorts: [
          { field: "score", direction: "asc" },
          { field: "score", direction: "desc" },
        ],
      }),
    ).rejects.toMatchObject({ code: "INVALID_REQUEST" });

    await expect(
      sdk.tickets.list({ ...page, sortBy: "title", sorts: [{ field: "score", direction: "asc" }] }),
    ).rejects.toMatchObject({ code: "INVALID_REQUEST" });

    expect(fetcher).not.toHaveBeenCalled();
  },
);

test(
  "Ticket history is read newest-first through the typed channel with its page",
  { tags: [Features.Audit, Features.TicketTypes, Features.Tickets], meta: { requirement: ["AUDIT-FR-0012"] } },
  async () => {
    const event = {
      id: "event-one",
      operation: "UPDATE",
      actor: { id: "user-one", username: "system", type: "USER" },
      occurredAt: "2026-12-19T18:00:00Z",
      // The contract reports an absent value as null.
      // oxlint-disable-next-line unicorn/no-null
      changes: [{ field: "title", before: "Old", after: null, sensitive: false }],
    };

    const fetcher = vi.fn<typeof fetch>(async () =>
      Response.json({
        success: true,
        data: [event],
        meta: { pagination: { offset: { currentPage: 2, pageSize: 10, totalItems: 11, totalPages: 2 } } },
      }),
    );

    vi.stubGlobal("fetch", fetcher);

    await expect(open().tickets.history({ id: "ticket-one", page: 2, pageSize: 10 })).resolves.toMatchObject({
      ok: true,
      value: { data: [event], meta: { pagination: { offset: { totalPages: 2 } } } },
    });

    const request = fetcher.mock.calls[0]?.[0];
    expect(request).toBeInstanceOf(Request);
    expect(new URL((request as Request).url).pathname).toBe("/api/bff/v0/tickets/ticket-one/history");
    expect(new URL((request as Request).url).searchParams.get("page")).toBe("2");
  },
);

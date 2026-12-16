import { http, HttpResponse } from "msw/http";
import {
  groups,
  historicalTemplate,
  historicalTickets,
  historicalTypes,
  pageOf,
  people,
  roles,
  success,
  ticketList,
  tickets,
  types,
} from "./fixtures.ts";

const json = HttpResponse.json;

// Deterministic analysis responses for visual scenarios, not a second query compiler.
const visualQueryFields = [
  {
    path: "updatedAt",
    reference: "object.updatedAt",
    valueType: "INSTANT",
    nullable: false,
    sortable: true,
    operators: ["==", "!=", ">", ">=", "<", "<="],
  },
  {
    path: "title",
    reference: "object.title",
    valueType: "STRING",
    nullable: false,
    sortable: true,
    operators: ["==", "!=", "contains"],
  },
  {
    path: "status",
    reference: "object.status",
    valueType: "STRING",
    nullable: false,
    sortable: true,
    operators: ["==", "!=", "contains"],
  },
  {
    path: "estimate",
    reference: "object.estimate",
    valueType: "NUMBER",
    nullable: true,
    sortable: true,
    operators: ["==", "!=", ">", ">=", "<", "<="],
  },
  {
    path: "legacy",
    reference: "object.legacy",
    valueType: "UUID",
    nullable: true,
    sortable: false,
    operators: ["==", "!="],
  },
];

function visualQueryAnalysis(expression, cursor) {
  const leaf = (label) => ({ kind: "CONDITION", label, children: [] });
  const result = { valid: false, fields: visualQueryFields, completions: [], diagnostics: [], tree: null };
  if (expression === "") {
    result.valid = true;
    result.tree = leaf("Always matches");
  } else if (expression === 'object.status == "Open" && (object.estimate >= 5 || object.estimate == null)') {
    result.valid = true;
    result.tree = {
      kind: "AND",
      label: "AND",
      children: [
        leaf('object.status == "Open"'),
        { kind: "OR", label: "OR", children: [leaf("object.estimate >= 5"), leaf("object.estimate == null")] },
      ],
    };
  } else {
    result.diagnostics = [
      {
        category: "SyntaxError",
        message: "Complete the expression.",
        span: { startLine: 1, startColumn: cursor, endLine: 1, endColumn: cursor },
      },
    ];
    if (expression.endsWith("object.est") && cursor === expression.length) {
      result.completions = [
        {
          label: "object.estimate",
          detail: "NUMBER",
          insertText: "object.estimate",
          start: cursor - "object.est".length,
          end: cursor,
        },
      ];
    } else if (expression.endsWith("object.estimate") && cursor === expression.length) {
      result.completions = visualQueryFields[3].operators.map((operator) => ({
        label: operator,
        detail: "NUMBER",
        insertText: " " + operator + " ",
        start: cursor,
        end: cursor,
      }));
    } else if (expression === 'object.estimate >= "five"') {
      result.diagnostics = [
        {
          category: "TypeError",
          message: "Expected a numeric value.",
          span: { startLine: 1, startColumn: 19, endLine: 1, endColumn: 25 },
        },
      ];
    }
  }
  return result;
}

function filterTickets(query, source) {
  const filter = query.get("quickFilterBy") ?? query.get("filterBy") ?? "";
  const title = filter.match(/contains\(object\.title, ("(?:[^"\\]|\\.)*")\)/)?.[1];
  const status = filter.match(/object\.status == ("(?:[^"\\]|\\.)*")/)?.[1];
  const type = query.get("ticketTypeId");
  if (title && JSON.parse(title) === "fixture-service-unavailable") {
    return json({ error: "Fixture service unavailable" }, { status: 503 });
  }
  const result = source.filter(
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
  const scopedTickets = new Map();
  const scopedFields = new Map();
  const registry = [
    {
      id: types[0].currentTemplate.fields[0].fieldId,
      key: "description",
      label: "Description",
      dataType: "STRING",
      status: "ACTIVE",
    },
  ];
  const scopeOf = (request) => request.headers.get("x-taskmigo-visual-scenario");
  const fieldScenario = (request) => scopeOf(request)?.startsWith("ticket-field-management:");
  const fieldRegistry = [
    { ...registry[0], operators: ["EQ", "NE", "CONTAINS"], sortable: true, nullable: true },
    {
      id: "00000000-0000-4000-8000-000000000801",
      key: "legacy",
      label: "Legacy reference",
      dataType: "UUID",
      status: "ARCHIVED",
      operators: ["EQ", "NE"],
      sortable: false,
      nullable: true,
    },
  ];
  const fieldsFor = (request) => scopedFields.get(scopeOf(request)) ?? fieldRegistry;
  const historical = (request) => scopeOf(request)?.startsWith("ticket-edit:");
  const typesFor = (request) => scopedTypes.get(scopeOf(request)) ?? (historical(request) ? historicalTypes : types);
  const ticketsFor = (request) =>
    scopedTickets.get(scopeOf(request)) ?? (historical(request) ? historicalTickets : tickets);

  return [
    http.get("/api/v0/tickets", ({ request }) => filterTickets(new URL(request.url).searchParams, ticketsFor(request))),
    http.post("/api/v0/language/analyze", async ({ request }) => {
      const { context, source, cursor } = await request.json();
      if (context !== "tickets.list") return json({ error: "Unsupported visual context" }, { status: 403 });
      return json(success(visualQueryAnalysis(source, cursor)));
    }),
    http.get("/api/v0/ticket-types", ({ request }) => json(success(typesFor(request)))),
    http.post("/api/v0/ticket-types", async ({ request }) => {
      const scope = scopeOf(request);
      if (!scope?.startsWith("ticket-type-management:")) {
        return json({ error: "Visual scenario scope required for mutation" }, { status: 400 });
      }
      const input = await request.json();
      const current = typesFor(request);
      if (current.some((type) => type.key === input.key)) {
        return json({ error: "Duplicate key" }, { status: 409 });
      }
      const fields = input.fields.map((selection) => registry.find((field) => field.id === selection.fieldId));
      if (
        fields.some((field) => !field) ||
        new Set(input.fields.map((field) => field.fieldId)).size !== fields.length
      ) {
        return json({ error: "Invalid fields" }, { status: 400 });
      }
      const id = "00000000-0000-4000-8000-" + String(900 + current.length).padStart(12, "0");
      const templateId = "00000000-0000-4000-8000-" + String(950 + current.length).padStart(12, "0");
      const created = {
        ...types[0],
        id,
        key: input.key,
        name: input.name,
        status: "ACTIVE",
        color: "oklch(0.55 0 0)",
        icon: "TICKET",
        currentTemplate: {
          ...types[0].currentTemplate,
          id: templateId,
          fields: fields.map((field, index) => ({
            fieldId: field.id,
            key: field.key,
            label: input.fields[index].label ?? field.label,
            dataType: field.dataType,
            required: input.fields[index].required,
            constraints: input.fields[index].constraints ?? {},
          })),
        },
      };
      scopedTypes.set(scope, [...current, created]);
      return json(success(created), { status: 201 });
    }),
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
      const patch = await request.json();
      if (patch.name === "fixture-access-denied") {
        return json({ error: "Access denied" }, { status: 403 });
      }
      const updated = {
        ...type,
        name: patch.name ?? type.name,
        status: patch.status ?? type.status,
        color: patch.color ?? type.color,
        icon: patch.icon ?? type.icon,
      };
      scopedTypes.set(
        scope,
        current.map((item) => (item.id === params.id ? updated : item)),
      );
      return json(success(updated));
    }),
    http.get("/api/v0/ticket-fields", ({ request }) =>
      json(
        success(
          fieldScenario(request)
            ? fieldsFor(request)
            : scopeOf(request)?.startsWith("ticket-type-management:")
              ? registry
              : [],
        ),
      ),
    ),
    http.post("/api/v0/ticket-fields", async ({ request }) => {
      if (!fieldScenario(request))
        return json({ error: "Visual scenario scope required for mutation" }, { status: 400 });
      const input = await request.json();
      const current = fieldsFor(request);
      if (current.some((field) => field.key === input.key)) return json({ error: "Duplicate key" }, { status: 409 });
      const created = {
        id: "00000000-0000-4000-8000-" + String(820 + current.length).padStart(12, "0"),
        key: input.key,
        label: input.label,
        dataType: input.dataType,
        status: "ACTIVE",
        operators: ["EQ", "NE", "GT", "LT"],
        sortable: true,
        nullable: true,
      };
      scopedFields.set(
        scopeOf(request),
        [...current, created].sort((a, b) => a.key.localeCompare(b.key)),
      );
      return json(success(created), { status: 201 });
    }),
    http.get("/api/v0/ticket-fields/:id", ({ params, request }) => {
      if (!fieldScenario(request)) return;
      const field = fieldsFor(request).find((item) => item.id === params.id);
      return field ? json(success(field)) : json({ error: "Not found" }, { status: 404 });
    }),
    http.patch("/api/v0/ticket-fields/:id", async ({ params, request }) => {
      if (!fieldScenario(request))
        return json({ error: "Visual scenario scope required for mutation" }, { status: 400 });
      const current = fieldsFor(request);
      const field = current.find((item) => item.id === params.id);
      if (!field) return json({ error: "Not found" }, { status: 404 });
      const patch = await request.json();
      if (patch.label === "fixture-access-denied") return json({ error: "Access denied" }, { status: 403 });
      const updated = { ...field, label: patch.label ?? field.label, status: patch.status ?? field.status };
      scopedFields.set(
        scopeOf(request),
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      return json(success(updated));
    }),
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
    http.get("/api/v0/ticket-types/:id/templates/:versionId", ({ params, request }) => {
      const template = typesFor(request).find((type) => type.id === params.id)?.currentTemplate;
      return template?.id === params.versionId
        ? json(success(template))
        : json({ error: "Not found" }, { status: 404 });
    }),
    http.get("/api/v0/tickets/:id", ({ params, request }) => {
      const ticket = ticketsFor(request).find((item) => item.id === params.id);
      const current = typesFor(request).find((item) => item.id === ticket?.ticketTypeId)?.currentTemplate;
      const template = ticket?.templateVersionId === historicalTemplate.id ? historicalTemplate : current;
      return ticket && template ? json(success({ ticket, template })) : json({ error: "Not found" }, { status: 404 });
    }),
    http.patch("/api/v0/tickets/:id", async ({ params, request }) => {
      const scope = scopeOf(request);
      if (!scope) {
        return json({ error: "Visual scenario scope required for mutation" }, { status: 400 });
      }
      const current = ticketsFor(request);
      const ticket = current.find((item) => item.id === params.id);
      if (!ticket) {
        return json({ error: "Not found" }, { status: 404 });
      }
      const patch = await request.json();
      if (patch.title === "fixture-access-denied") {
        return json({ error: "Access denied" }, { status: 403 });
      }
      const updated = {
        ...ticket,
        title: patch.title ?? ticket.title,
        status: patch.status ?? ticket.status,
        customFields: Object.fromEntries(
          Object.entries({ ...ticket.customFields, ...patch.customFields }).filter(([, value]) => value !== null),
        ),
      };
      scopedTickets.set(
        scope,
        current.map((item) => (item.id === params.id ? updated : item)),
      );
      return json(success(updated));
    }),
  ];
}

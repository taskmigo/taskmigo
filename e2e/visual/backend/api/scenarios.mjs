import assert from "node:assert/strict";

import { http, HttpResponse } from "msw/http";
import {
  groups,
  historicalTemplate,
  historicalTickets,
  historicalTypes,
  pageOf,
  people,
  roles,
  signedInUserId,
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

// Diagnostic spans are zero-based and must stay inside the source: the editor shows a diagnostic whose span
// falls outside it as loose text below the field instead of underlining it. Derive spans from the text.
function spanBetween(source, from, to) {
  const position = (offset) => {
    const lines = source.slice(0, offset).split("\n");

    return { line: lines.length, column: lines.at(-1).length };
  };
  const start = position(from);
  const end = position(to);

  return { startLine: start.line, startColumn: start.column, endLine: end.line, endColumn: end.column };
}

function spanOf(source, fragment) {
  const offset = source.indexOf(fragment);
  assert(offset >= 0, "Diagnostic fragment " + JSON.stringify(fragment) + " is not in the source");

  return spanBetween(source, offset, offset + fragment.length);
}

function atEnd(source) {
  return spanBetween(source, source.length, source.length);
}

export function assertLocated(source, analysis) {
  const lines = source.split("\n");
  for (const { span } of analysis.diagnostics) {
    const inside = (line, column) =>
      line >= 1 && line <= lines.length && column >= 0 && column <= lines[line - 1].length;
    assert(
      inside(span.startLine, span.startColumn) && inside(span.endLine, span.endColumn),
      "Diagnostic span lies outside the source: " + JSON.stringify({ source, span }),
    );
    assert(
      span.startLine < span.endLine || (span.startLine === span.endLine && span.startColumn <= span.endColumn),
      "Diagnostic span ends before it starts: " + JSON.stringify(span),
    );
  }

  return analysis;
}

const peopleQueryFields = ["username", "firstName", "lastName", "displayName", "status"].map((path) => ({
  path,
  reference: "object." + path,
  valueType: "STRING",
  nullable: false,
  sortable: true,
  operators: ["==", "!=", "contains"],
}));

const visualSchemaRevision = "a".repeat(64);

const peopleExpressionSource = 'object.status == "ACTIVE" && contains(object.username, "a")';

// Deterministic analysis for the People expression screens, like visualQueryAnalysis for Tickets.
export function peopleQueryAnalysis(expression) {
  return assertLocated(expression, describePeopleQuery(expression));
}

function describePeopleQuery(expression) {
  const leaf = (label) => ({ kind: "CONDITION", label, children: [] });
  const result = { schemaRevision: visualSchemaRevision, valid: false, diagnostics: [], tree: null };
  if (expression === "") {
    result.valid = true;
    result.tree = leaf("Always matches");
  } else if (expression === peopleExpressionSource) {
    result.valid = true;
    result.tree = {
      kind: "AND",
      label: "AND",
      children: [leaf('object.status == "ACTIVE"'), leaf('contains(object.username, "a")')],
    };
  } else if (expression === "object.status == 5") {
    result.diagnostics = [
      {
        category: "TypeError",
        message: "Expected a text value.",
        span: spanOf(expression, "5"),
      },
    ];
  } else {
    result.diagnostics = [
      {
        category: "SyntaxError",
        message: "Complete the expression.",
        span: atEnd(expression),
      },
    ];
  }
  return result;
}

export function visualQueryAnalysis(expression) {
  return assertLocated(expression, describeTicketQuery(expression));
}

function describeTicketQuery(expression) {
  const leaf = (label) => ({ kind: "CONDITION", label, children: [] });
  const result = { schemaRevision: visualSchemaRevision, valid: false, diagnostics: [], tree: null };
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
        span: atEnd(expression),
      },
    ];
    if (expression === 'object.estimate >= "five"') {
      result.diagnostics = [
        {
          category: "TypeError",
          message: "Expected a numeric value.",
          span: spanOf(expression, '"five"'),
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

const quoted = String.raw`("(?:[^"\\]|\\.)*")`;

// Deterministic stand-in for the query language: only the forms the People screen sends.
function filterPeople(filter, source) {
  const contains = [
    ...filter.matchAll(new RegExp(String.raw`contains\(object\.(\w+), ` + quoted + String.raw`\)`, "g")),
  ];
  const status = filter.match(new RegExp(String.raw`object\.status == ` + quoted))?.[1];

  return source.filter(
    (item) =>
      contains.every(([, field, value]) =>
        String(item[field] ?? "")
          .toLowerCase()
          .includes(JSON.parse(value).toLowerCase()),
      ) &&
      (!status || item.status === JSON.parse(status)),
  );
}

function sortPeople(sorts, source) {
  const rules = sorts.map((sort) => ({ field: sort.replace(/^-/, ""), direction: sort.startsWith("-") ? -1 : 1 }));

  return [...source].sort((a, b) => {
    for (const { field, direction } of rules) {
      const order = String(a[field] ?? "").localeCompare(String(b[field] ?? ""));
      if (order !== 0) return order * direction;
    }

    return 0;
  });
}

function listPeople(request, source) {
  const query = new URL(request.url).searchParams;
  const filter = query.get("filterBy") ?? "";
  if (filter.includes("fixture-invalid-search")) {
    return json({ error: "Invalid filter expression" }, { status: 400 });
  }
  const result = sortPeople(query.getAll("sortBy"), filterPeople(filter, source));

  return json(pageOf(result, query));
}

function listAssignable(request, source) {
  const query = new URL(request.url).searchParams;
  const term = query.get("filterBy")?.match(new RegExp(String.raw`contains\(object\.displayName, ` + quoted))?.[1];
  const result = term
    ? source.filter((item) => item.displayName.toLowerCase().includes(JSON.parse(term).toLowerCase()))
    : source;

  return json(pageOf(result, query));
}

export function createWorkspaceHandlers() {
  const scopedTypes = new Map();
  const scopedTickets = new Map();
  const scopedFields = new Map();
  const scopedPeople = new Map();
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
  const peopleFor = (request) =>
    scopedPeople.get(scopeOf(request)) ?? people.filter((item) => item.id !== signedInUserId);
  const typesFor = (request) => scopedTypes.get(scopeOf(request)) ?? (historical(request) ? historicalTypes : types);
  const ticketsFor = (request) =>
    scopedTickets.get(scopeOf(request)) ?? (historical(request) ? historicalTickets : tickets);

  const referenceInstant = "2026-12-20T00:00:00Z";
  const utcPreference = {
    timeZone: "UTC",
    effectiveTimeZone: "UTC",
    unavailable: false,
    editable: true,
    tzdbVersion: "2026b",
    referenceInstant,
    offset: "+00:00",
    localTime: referenceInstant.slice(0, -1),
  };
  return [
    http.get("/api/v1/me/timezone", () => json(utcPreference)),
    http.get("/api/v1/timezones", () =>
      json({
        tzdbVersion: "2026b",
        referenceInstant,
        timezones: [
          { id: "UTC", offset: "+00:00", standardOffset: "+00:00", daylightSaving: false, fixedOffset: true },
        ],
      }),
    ),
    http.post("/api/v1/timezones/convert", async ({ request }) => {
      const { timeZone, instants = [], localTimes = [], dates = [] } = await request.json();
      if (timeZone !== "UTC") return json({ error: "Unrecognized fixture zone" }, { status: 400 });
      return json({
        tzdbVersion: "2026b",
        instants: instants.map((instant) => ({ instant, localTime: instant.slice(0, -1), offset: "+00:00" })),
        localTimes: localTimes.map((localTime) => ({
          localTime,
          occurrences: [{ offset: "+00:00", instant: new Date(localTime + "Z").toISOString() }],
        })),
        dates: dates.map((date) => ({
          date,
          start: date + "T00:00:00Z",
          startOffset: "+00:00",
          endOffset: "+00:00",
          endExclusive: new Date(Date.parse(date + "T00:00:00Z") + 86400000).toISOString(),
        })),
      });
    }),
    http.get("/api/v0/tickets", ({ request }) => filterTickets(new URL(request.url).searchParams, ticketsFor(request))),
    http.get("/api/v0/language/schema", ({ request }) => {
      const context = new URL(request.url).searchParams.get("context");
      const fields = { "tickets.list": visualQueryFields, "identity.users.list": peopleQueryFields }[context ?? ""];
      if (!fields) {
        return json({ error: "Unsupported visual context" }, { status: 403 });
      }
      return json(success({ revision: visualSchemaRevision, fields }));
    }),
    http.post("/api/v0/language/analyze", async ({ request }) => {
      const { context, source } = await request.json();
      if (context === "identity.users.list") return json(success(peopleQueryAnalysis(source)));
      if (context !== "tickets.list") return json({ error: "Unsupported visual context" }, { status: 403 });
      return json(success(visualQueryAnalysis(source)));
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
    http.get("/api/v0/users", ({ request }) => listPeople(request, peopleFor(request))),
    http.post("/api/v0/users", async ({ request }) => {
      const scope = scopeOf(request);
      if (!scope) return json({ error: "Visual scenario scope required for mutation" }, { status: 400 });
      const current = peopleFor(request);
      const body = await request.json();
      if (current.some((item) => item.username === body.username)) {
        return json({ error: "Username already in use" }, { status: 409 });
      }
      const created = {
        id: "00000000-0000-4000-8000-" + String(700 + current.length).padStart(12, "0"),
        username: body.username,
        firstName: body.firstName,
        lastName: body.lastName,
        displayName: body.firstName + " " + body.lastName,
        status: "ACTIVE",
      };
      scopedPeople.set(scope, [...current, created]);
      return json(success({ id: created.id }), { status: 201 });
    }),
    http.delete("/api/v0/users/:id", ({ params, request }) => {
      const scope = scopeOf(request);
      if (!scope) return json({ error: "Visual scenario scope required for mutation" }, { status: 400 });
      const current = peopleFor(request);
      const target = current.find((item) => item.id === params.id);
      if (!target) return json({ error: "Not found" }, { status: 404 });
      scopedPeople.set(
        scope,
        current.map((item) =>
          item === target ? { ...item, status: "RETAINED", retainedAt: "2026-12-18T09:00:00Z" } : item,
        ),
      );
      return json({ ...success(null), data: undefined });
    }),
    http.get("/api/v0/groups", ({ request }) => listAssignable(request, groups)),
    http.get("/api/v0/roles", ({ request }) => listAssignable(request, roles)),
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
    http.get("/api/v0/tickets/:id/history", ({ request }) => {
      const searchParams = new URL(request.url).searchParams;
      const linh = { id: "00000000-0000-4000-8000-000000000011", username: "linh.tran", type: "user" };
      const minh = { id: "00000000-0000-4000-8000-000000000012", username: "minh.pham", type: "user" };
      const phong = { id: "00000000-0000-4000-8000-000000000013", username: "phong.nguyen", type: "user" };
      const longBefore = [
        "Steps to reproduce:",
        "1. Open the sign-in page",
        "2. Enter a valid username and a wrong password",
        "3. Select Sign in",
        "",
        "Expected: a clear message that explains what to do next",
        "Actual: a generic error is shown",
        "Browser: Firefox 128 on Windows 11",
        "Build: 1.4.0",
        "Environment: staging",
        "Notes: reproducible",
      ].join("\n");
      const longAfter = longBefore
        .replace("Actual: a generic error is shown", 'Actual: the message says only "Error" and gives no next step')
        .replace("Notes: reproducible", "Notes: reproducible every time, also with a locked account");
      const events = [
        {
          id: "00000000-0000-4000-8000-000000000a05",
          operation: "UPDATE",
          actor: phong,
          occurredAt: "2026-03-05T08:20:00Z",
          changes: [
            {
              field: "title",
              before: "Login error is unclear",
              after: "Login error message is difficult to understand",
              sensitive: false,
            },
            { field: "status", before: "open", after: "in_progress", sensitive: false },
            { field: "customFields.legacyEstimate", before: 0, after: 5, sensitive: false },
            { field: "customFields.legacyFlag", before: false, after: true, sensitive: false },
            { field: "customFields.legacySeverity", before: "low", after: "high", sensitive: false },
            {
              field: "customFields.description",
              before: "The login error is unclear.",
              after: "The login error message does not say what to do next.",
              sensitive: false,
            },
          ],
        },
        {
          id: "00000000-0000-4000-8000-000000000a04",
          operation: "UPDATE",
          actor: linh,
          occurredAt: "2026-03-04T14:15:00Z",
          changes: [{ field: "customFields.description", before: longBefore, after: longAfter, sensitive: false }],
        },
        {
          id: "00000000-0000-4000-8000-000000000a03",
          operation: "UPDATE",
          actor: minh,
          occurredAt: "2026-03-03T09:40:00Z",
          changes: [
            { field: "customFields.legacySeverity", after: "low", sensitive: false },
            { field: "customFields.legacyEstimate", before: 3, after: null, sensitive: false },
            { field: "customFields.description", before: "Needs triage", after: "", sensitive: false },
            {
              field: "customFields.legacyNote",
              before: "- confirm\n- reproduce\n- fix",
              after: "- confirm\n- reproduce\n- fix\n",
              sensitive: false,
            },
          ],
        },
        {
          id: "00000000-0000-4000-8000-000000000a02",
          operation: "CREATE",
          actor: linh,
          occurredAt: "2026-03-02T09:00:00Z",
          changes: [
            { field: "title", after: "Login error is unclear", sensitive: false },
            { field: "status", after: "open", sensitive: false },
            { field: "customFields.legacyEstimate", after: 0, sensitive: false },
          ],
        },
      ];
      for (let day = 1; day < 10; day++) {
        events.push({
          id: `00000000-0000-4000-8000-0000000001${String(day).padStart(2, "0")}`,
          operation: "UPDATE",
          actor: day % 2 === 0 ? minh : linh,
          occurredAt: `2026-03-01T${String(18 - day).padStart(2, "0")}:00:00Z`,
          changes: [{ field: "status", before: "in_progress", after: "open", sensitive: false }],
        });
      }
      return json(pageOf(events, searchParams));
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

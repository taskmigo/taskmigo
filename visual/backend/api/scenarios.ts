import assert from "node:assert/strict";

import { http, HttpResponse } from "msw/http";

import type {
  AccessInherited,
  AccessReference,
  ChangeUserSettingsRequest,
  CreateGroupRequest,
  CreateRoleRequest,
  CreateTicketFieldRequest,
  CreateTicketTemplateRequest,
  CreateTicketTypeRequest,
  CreateUserRequest,
  HistoryEvent,
  LanguageAnalysisRequest,
  Node as QueryNode,
  RegisteredTicketField,
  RunStatementPlaygroundRequest,
  Span,
  TicketTemplateField,
  TicketTemplateFieldRequest,
  TicketTemplateVersion,
  UpdateGroupRequest,
  UpdateRoleRequest,
  UpdateTicketFieldRequest,
  UpdateTicketRequest,
  UpdateTicketTypeRequest,
  UpdateUserRequest,
  UserDetail,
} from "#/generated/models.ts";

import {
  type AccessResources,
  change,
  createGroup,
  createRole,
  groupDetail,
  initialAccess,
  installedGroup,
  installedRole,
  type Resource,
  roleDetail,
  statements,
} from "./access-resources.ts";
import { createAclLog } from "./acl-log.ts";
import {
  groups,
  historicalTemplate,
  historicalTickets,
  historicalTypes,
  pageOf,
  people,
  type Person,
  roles,
  signedInUserId,
  success,
  type Ticket,
  ticketList,
  tickets,
  type TicketType,
  types,
} from "./fixtures.ts";
import { grantHolders, grantsOf, organizationAccess, organizationHistory, organizations } from "./organizations.ts";
import { playgroundOperations, runPlayground } from "./statement-playground.ts";
import { createDiscussionHandlers } from "./ticket-discussions.ts";
import {
  bugTemplates,
  bugValues,
  dateTimeRegistry,
  dateTimeTemplates,
  dateTimeValues,
  registry,
} from "./ticket-administration.ts";
import { settingsWith, timeZones } from "./time-zones.ts";

const json = HttpResponse.json;
const aclLog = createAclLog({ people, roles, groups });

const typesWith = (bug: TicketTemplateVersion): TicketType[] =>
  types.map((type) => (type.key === "bug" ? { ...type, currentTemplate: bug } : type));
const ticketsWith = (bug: { id: string }, customFields: Record<string, unknown>): Ticket[] =>
  tickets.map((ticket, index) => (index === 0 ? { ...ticket, templateVersionId: bug.id, customFields } : ticket));
const managedTypes = typesWith(bugTemplates[1]!);
const managedTickets = ticketsWith(bugTemplates[1]!, bugValues);
const dateTimeTypes = typesWith(dateTimeTemplates[1]!);
const dateTimeTickets = ticketsWith(dateTimeTemplates[1]!, dateTimeValues);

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
function spanBetween(source: string, from: number, to: number): Required<Span> {
  const position = (offset: number) => {
    const lines = source.slice(0, offset).split("\n");

    return { line: lines.length, column: lines.at(-1)!.length };
  };
  const start = position(from);
  const end = position(to);

  return { startLine: start.line, startColumn: start.column, endLine: end.line, endColumn: end.column };
}

function spanOf(source: string, fragment: string) {
  const offset = source.indexOf(fragment);
  assert(offset >= 0, "Diagnostic fragment " + JSON.stringify(fragment) + " is not in the source");

  return spanBetween(source, offset, offset + fragment.length);
}

function atEnd(source: string) {
  return spanBetween(source, source.length, source.length);
}

/** What the language service answers about an expression. */
interface Analysis {
  schemaRevision: string;
  valid: boolean;
  diagnostics: { category: string; message: string; span: Required<Span> }[];
  tree: QueryNode | null;
}

export function assertLocated<Answer extends Pick<Analysis, "diagnostics">>(source: string, analysis: Answer) {
  const lines = source.split("\n");
  for (const { span } of analysis.diagnostics) {
    const inside = (line: number, column: number) =>
      line >= 1 && line <= lines.length && column >= 0 && column <= lines[line - 1]!.length;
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

// Display fields only, one row per Statement, ordered by code like the server.
// Direct assignments kept apart from inherited ones, each inherited entry naming where it comes from.
type Named = Pick<Resource, "id" | "code" | "displayName">;
type Source = { kind: "GROUP" | "ROLE" } & Pick<Resource, "id" | "displayName">;

function accessReference({ id, code, displayName }: Named): AccessReference {
  return { id, code, displayName };
}

// Every person belongs to the installed Global Group, which grants them Basic User.
const mandatoryGroup = { ...accessReference(installedGroup), mandatory: true };
const basicUser = inherited(installedRole, { kind: "GROUP", ...installedGroup });

function inherited(item: Named, ...sources: Source[]): AccessInherited {
  return {
    ...accessReference(item),
    via: sources.map(({ kind, ...source }) => ({ kind, id: source.id, displayName: source.displayName })),
  };
}

// A person with many, long-named assignments, to show the lists hold up with real-world volume.
function crowdedAccess(): Pick<UserDetail, "groups" | "roles"> {
  const make = (prefix: string, names: string[]): Named[] =>
    names.map((displayName, index) => ({
      id: `00000000-0000-4000-8000-${prefix}${String(index).padStart(8, "0")}`,
      code: displayName.toUpperCase().replaceAll(/[^A-Z]+/g, "_"),
      displayName,
    }));
  const assignedGroups = make("9100", [
    "Engineering",
    "Platform reliability and on-call rotation for the payments and settlement services",
    "Customer support (EMEA, tier 2 escalations)",
    "Security champions",
    "Data science",
    "Finance operations",
    "Mobile engineering (iOS and Android)",
    "Design systems guild",
    "Release managers",
    "Internal tools",
    "Quality assurance",
    "Technical writers",
    "Partner integrations",
    "Executive staff briefing recipients",
  ]);
  const childGroups = make("9101", [
    "Backend services",
    "Frontend web",
    "Infrastructure as code reviewers",
    "Incident commanders",
    "Support tier 1",
    "Support tier 3",
    "Pen-test reviewers",
    "Analytics engineering",
    "Accounts payable",
    "Accounts receivable",
    "iOS releases",
    "Android releases",
    "Design tokens maintainers",
    "Hotfix approvers",
    "Docs reviewers",
    "Integration partners (read only)",
  ]);
  const assignedRoles = make("9200", [
    "Developer",
    "Reviewer with permission to approve changes to the production deployment pipeline",
    "Incident responder",
    "Billing viewer",
    "Support agent",
    "Ticket administrator",
  ]);
  const childRoles = make("9201", [
    "Member",
    "Ticket reader",
    "Ticket commenter",
    "Report viewer",
    "Audit log reader",
    "Deployment observer",
    "Customer data (masked)",
    "Knowledge base editor",
  ]);
  const source = (kind: Source["kind"], item: Named): Source => ({ kind, id: item.id, displayName: item.displayName });
  const inheritedGroups = childGroups.map((item, index) => ({
    ...accessReference(item),
    via:
      index % 5 === 0
        ? [0, 1, 2].map((at) => source("GROUP", assignedGroups[at]!))
        : [source("GROUP", assignedGroups[index % assignedGroups.length]!)],
  }));
  const inheritedRoles = childRoles.map((item, index) => ({
    ...accessReference(item),
    via:
      index % 3 === 0
        ? [source("ROLE", assignedRoles[1]!), source("GROUP", assignedGroups[3]!)]
        : [source("ROLE", assignedRoles[index % assignedRoles.length]!)],
  }));

  return {
    groups: { assigned: [mandatoryGroup, ...assignedGroups.map(accessReference)], inherited: inheritedGroups },
    roles: { assigned: assignedRoles.map(accessReference), inherited: [...inheritedRoles, basicUser] },
  };
}

const effectiveStatements = [
  { code: "legacy_export_request" },
  { code: "ticket_create_request", description: "Lets a person create Tickets." },
  {
    code: "ticket_history_object_creator",
    description: "Allows only the creator of a Ticket to view its history.",
  },
  {
    code: "ticket_update_object_allow",
    description: "Allows System Operator and Administrator to update Ticket objects.",
  },
  {
    code: "user_delete_deny_self",
    description: "Prevents a User from deleting the account they are signed in with.",
  },
  {
    code: "user_list_hide_self",
    description: "Hides the signed-in User from the users API so People never lists the account in use.",
  },
];

const peopleExpressionSource = 'object.status == "ACTIVE" && contains(object.username, "a")';

// Deterministic analysis for the People expression screens, like visualQueryAnalysis for Tickets.
export function peopleQueryAnalysis(expression: string) {
  return assertLocated(expression, describePeopleQuery(expression));
}

function describePeopleQuery(expression: string): Analysis {
  const leaf = (label: string): QueryNode => ({ kind: "CONDITION", label, children: [] });
  const result: Analysis = { schemaRevision: visualSchemaRevision, valid: false, diagnostics: [], tree: null };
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

export function visualQueryAnalysis(expression: string) {
  return assertLocated(expression, describeTicketQuery(expression));
}

function describeTicketQuery(expression: string): Analysis {
  const leaf = (label: string): QueryNode => ({ kind: "CONDITION", label, children: [] });
  const result: Analysis = { schemaRevision: visualSchemaRevision, valid: false, diagnostics: [], tree: null };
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

/** The text of a quoted value in a filter. */
const textOf = (literal: string) => String(JSON.parse(literal));

function filterTickets(query: URLSearchParams, source: readonly Ticket[]) {
  const filter = query.get("quickFilterBy") ?? query.get("filterBy") ?? "";
  const title = filter.match(/contains\(object\.title, ("(?:[^"\\]|\\.)*")\)/)?.[1];
  const status = filter.match(/object\.status == ("(?:[^"\\]|\\.)*")/)?.[1];
  const type = query.get("ticketTypeId");
  if (title && textOf(title) === "fixture-service-unavailable") {
    return json({ error: "Fixture service unavailable" }, { status: 503 });
  }
  const result = source.filter(
    (item) =>
      (!title || item.title.toLowerCase().includes(textOf(title).toLowerCase())) &&
      (!status || item.status === textOf(status)) &&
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
function filterPeople(filter: string, source: readonly Person[]) {
  const contains = [
    ...filter.matchAll(new RegExp(String.raw`contains\(object\.(\w+), ` + quoted + String.raw`\)`, "g")),
  ];
  const status = filter.match(new RegExp(String.raw`object\.status == ` + quoted))?.[1];

  return source.filter(
    (item) =>
      contains.every(([, field = "", value = ""]) =>
        String(item[field as keyof Person] ?? "")
          .toLowerCase()
          .includes(textOf(value).toLowerCase()),
      ) &&
      (!status || item.status === textOf(status)),
  );
}

function sortPeople(sorts: string[], source: readonly Person[]) {
  const rules = sorts.map((sort) => ({
    field: sort.replace(/^-/, "") as keyof Person,
    direction: sort.startsWith("-") ? -1 : 1,
  }));

  return [...source].sort((a, b) => {
    for (const { field, direction } of rules) {
      const order = String(a[field] ?? "").localeCompare(String(b[field] ?? ""));
      if (order !== 0) return order * direction;
    }

    return 0;
  });
}

function listPeople(request: Request, source: readonly Person[]) {
  const query = new URL(request.url).searchParams;
  const filter = query.get("filterBy") ?? "";
  if (filter.includes("fixture-invalid-search")) {
    return json({ error: "Invalid filter expression" }, { status: 400 });
  }
  const result = sortPeople(query.getAll("sortBy"), filterPeople(filter, source));

  return json(pageOf(result, query));
}

function listAssignable(request: Request, source: Partial<Named>[]) {
  const query = new URL(request.url).searchParams;
  const [, field, term] =
    query.get("filterBy")?.match(new RegExp(String.raw`contains\(object\.(displayName|code), ` + quoted)) ?? [];
  const result = term
    ? source.filter((item) =>
        (item[field as "code" | "displayName"] ?? "").toLowerCase().includes(textOf(term).toLowerCase()),
      )
    : source;

  return json(pageOf(result, query));
}

const scopeOf = (request: Request) => request.headers.get("x-taskmigo-visual-scenario");

type AccessBody = CreateGroupRequest & CreateRoleRequest;

interface AccessKind<Item> {
  kind: keyof AccessResources;
  items: (access: AccessResources) => Item[];
  replace: (access: AccessResources, items: Item[]) => AccessResources;
  detail: (access: AccessResources, item: Item) => object;
  create: (body: AccessBody, number: number) => Item;
}

// Groups and Roles answer alike; each scenario changes its own copy of both.
function accessHandlers<Item extends Resource>(
  scopedAccess: Map<string, AccessResources>,
  { kind, items, replace, detail, create }: AccessKind<Item>,
) {
  const accessFor = (request: Request) => scopedAccess.get(scopeOf(request) ?? "") ?? initialAccess(groups, roles);
  const itemsFor = (request: Request) => items(accessFor(request));
  const find = (request: Request, id: unknown) => itemsFor(request).find((item) => item.id === id);
  const save = (request: Request, changed: Item[]) =>
    scopedAccess.set(scopeOf(request) ?? "", replace(accessFor(request), changed));
  const done = () => json({ ...success(null), data: undefined });
  const refusal = (request: Request, id: unknown) => {
    if (!scopeOf(request)) return json({ error: "Visual scenario scope required for mutation" }, { status: 400 });
    if (!find(request, id)) return json({ error: "Not found" }, { status: 404 });
    if (find(request, id)?.managed) return json({ error: "Installed with the product" }, { status: 409 });
    return undefined;
  };

  return [
    // The installed entry shows only where a scenario manages Groups and Roles.
    // Add person asks for the installed entries alone, to show the Group that everyone joins.
    http.get("/api/v0/" + kind, ({ request }) => {
      const filter = new URL(request.url).searchParams.get("filterBy");
      const onlyManaged = filter === "object.managed == true";
      const showsManaged = onlyManaged || scopeOf(request)?.startsWith("access-management:");

      return listAssignable(
        request,
        itemsFor(request).filter((item) => (item.managed ? showsManaged : !onlyManaged)),
      );
    }),
    http.post("/api/v0/" + kind, async ({ request }) => {
      if (!scopeOf(request)) return json({ error: "Visual scenario scope required for mutation" }, { status: 400 });
      const body = (await request.json()) as AccessBody;
      const current = itemsFor(request);
      if (current.some((item) => item.code === body.code)) return json({ error: "Code in use" }, { status: 409 });
      const created = create(body, current.length);
      save(request, [...current, created]);
      return json(success({ id: created.id }), { status: 201 });
    }),
    http.get("/api/v0/" + kind + "/:id", ({ params, request }) => {
      const item = find(request, params["id"]);
      return item ? json(success(detail(accessFor(request), item))) : json({ error: "Not found" }, { status: 404 });
    }),
    http.patch("/api/v0/" + kind + "/:id", async ({ params, request }) => {
      const refused = refusal(request, params["id"]);
      if (refused) return refused;
      const body = (await request.json()) as UpdateGroupRequest | UpdateRoleRequest;
      save(
        request,
        itemsFor(request).map((item) => (item.id === params["id"] ? change(item, body) : item)),
      );
      return done();
    }),
    http.delete("/api/v0/" + kind + "/:id", ({ params, request }) => {
      const refused = refusal(request, params["id"]);
      if (refused) return refused;
      save(
        request,
        itemsFor(request).filter((item) => item.id !== params["id"]),
      );
      return done();
    }),
  ];
}

type Field = Required<RegisteredTicketField>;

interface Information {
  request: Request;
  params: Record<string, unknown>;
}

export function createWorkspaceHandlers() {
  const scopedTypes = new Map<string, TicketType[]>();
  const scopedTickets = new Map<string, Ticket[]>();
  const scopedFields = new Map<string, Field[]>();
  const scopedPeople = new Map<string, Person[]>();
  const scopedAccess = new Map<string, AccessResources>();
  const scopedTemplates = new Map<string, TicketTemplateVersion[]>();
  const scopedTimeZones = new Map<string, string>();
  const pick = <Source extends object, Key extends keyof Source>(source: Source, keys: Key[]) =>
    Object.fromEntries(keys.filter((key) => key in source).map((key) => [key, source[key]])) as Partial<
      Pick<Source, Key>
    >;
  const fieldScenario = (request: Request) => scopeOf(request)?.startsWith("ticket-field-management:");
  const dateTimes = (request: Request) => scopeOf(request)?.startsWith("ticket-date-time");
  const fieldsFor = (request: Request) =>
    scopedFields.get(scopeOf(request) ?? "") ?? (dateTimes(request) ? dateTimeRegistry : registry);
  const historical = (request: Request) => scopeOf(request)?.startsWith("ticket-edit:");
  const peopleFor = (request: Request) =>
    scopedPeople.get(scopeOf(request) ?? "") ?? people.filter((item) => item.id !== signedInUserId);
  const typeScenario = (request: Request) => scopeOf(request)?.startsWith("ticket-type-management:");
  const managed = (request: Request) => typeScenario(request) || scopeOf(request)?.startsWith("ticket-enum:");
  const initialTypes = (request: Request) => {
    if (dateTimes(request)) return dateTimeTypes;
    return managed(request) ? managedTypes : types;
  };
  const typesFor = (request: Request) =>
    scopedTypes.get(scopeOf(request) ?? "") ?? (historical(request) ? historicalTypes : initialTypes(request));
  const initialTickets = (request: Request) => {
    if (dateTimes(request)) return dateTimeTickets;
    return managed(request) ? managedTickets : tickets;
  };
  const templatesFor = (request: Request, typeId: unknown): TicketTemplateVersion[] => {
    const type = typesFor(request).find((item) => item.id === typeId);
    if (dateTimes(request) && type?.key === "bug") return dateTimeTemplates;
    if (managed(request) && type?.key === "bug") return scopedTemplates.get(scopeOf(request) ?? "") ?? bugTemplates;
    return type?.currentTemplate ? [type.currentTemplate] : [];
  };
  const resolvedFields = (fields: TicketTemplateFieldRequest[]): TicketTemplateField[] =>
    fields.map((selection) => {
      const field = registry.find((item) => item.id === selection.fieldId);
      if (!field) throw new Error("Unknown visual fixture field " + selection.fieldId);
      return {
        fieldId: field.id,
        key: field.key,
        labels: selection.labels ?? field.labels,
        dataType: field.dataType,
        required: selection.required ?? false,
        constraints: selection.constraints ?? {},
      };
    });
  const ticketsFor = (request: Request) =>
    scopedTickets.get(scopeOf(request) ?? "") ?? (historical(request) ? historicalTickets : initialTickets(request));
  // Accounts have chosen UTC unless a scenario starts without a choice, or is about entering times.
  const initialTimeZone = (request: Request) => {
    if (dateTimes(request)) return "America/New_York";
    return scopeOf(request)?.startsWith("time-zone-unset:") ? null : "UTC";
  };
  const settingsFor = (request: Request) =>
    settingsWith(scopedTimeZones.get(scopeOf(request) ?? "") ?? initialTimeZone(request));

  // Elsewhere the account only works in the default Organization, and neither manages Organizations nor access there.
  const managesOrganizations = (request: Request) => scopeOf(request)?.startsWith("organizations:") === true;
  const inOrganizations = (request: Request, answer: () => object) =>
    managesOrganizations(request) ? json(answer()) : json({ error: "Forbidden" }, { status: 403 });
  const inOrganization = (answer: (information: Information) => object) => (information: Information) =>
    new URL(information.request.url).searchParams.has("organizationId")
      ? inOrganizations(information.request, () => answer(information))
      : undefined;

  return [
    http.get("/api/v0/me/organizations", ({ request }) =>
      json(success(managesOrganizations(request) ? organizations : organizations.slice(0, 1))),
    ),
    http.get("/api/v0/organizations", ({ request }) => inOrganizations(request, () => success(organizations))),
    http.get("/api/v0/organizations/:id/history", ({ request }) =>
      inOrganizations(request, () => pageOf(organizationHistory, new URL(request.url).searchParams)),
    ),
    // A handler without an answer leaves the request to the next one, which answers for the Instance.
    http.get(
      "/api/v0/grants/users",
      inOrganization(({ request }) => {
        const query = new URL(request.url).searchParams;
        const id = query.get("filterBy")?.match(/object\.id == "([^"]+)"/)?.[1];

        return pageOf(
          grantHolders.filter(({ userId }) => !id || userId === id),
          query,
        );
      }),
    ),
    http.get(
      "/api/v0/grants/users/:id",
      inOrganization(({ params }) => success(grantsOf(String(params["id"])))),
    ),
    ...(["groups", "roles", "statements"] as const).map((kind) =>
      http.get(
        "/api/v0/" + kind,
        inOrganization(({ request }) => pageOf(organizationAccess[kind], new URL(request.url).searchParams)),
      ),
    ),
    ...createDiscussionHandlers({ people, signedInUserId, pageOf, success, scopeOf }),
    http.get("/api/v0/me/settings", ({ request }) =>
      scopeOf(request)?.startsWith("ticket-date-time-locked:")
        ? json({ error: "Settings unavailable" }, { status: 503 })
        : json(success(settingsFor(request))),
    ),
    http.patch("/api/v0/me/settings", async ({ request }) => {
      const scope = scopeOf(request);
      const { timeZone } = (await request.json()) as ChangeUserSettingsRequest;
      if (timeZone) {
        if (!scope) return json({ error: "Visual scenario scope required for mutation" }, { status: 400 });
        scopedTimeZones.set(scope, timeZone);
      }
      return json(success(settingsFor(request)));
    }),
    http.get("/api/v0/me/settings/time-zones", () => json(success(timeZones))),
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
      const { context, source } = (await request.json()) as LanguageAnalysisRequest;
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
      const input = (await request.json()) as CreateTicketTypeRequest;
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
      const created: TicketType = {
        ...types[0]!,
        id,
        key: input.key,
        name: input.name,
        status: "ACTIVE",
        color: "oklch(0.55 0 0)",
        icon: "TICKET",
        currentTemplate: {
          ...types[0]!.currentTemplate,
          id: templateId,
          fields: resolvedFields(input.fields),
        },
      };
      scopedTypes.set(scope, [...current, created]);
      return json(success(created), { status: 201 });
    }),
    http.get("/api/v0/ticket-types/:id", ({ params, request }) => {
      const type = typesFor(request).find((item) => item.id === params["id"]);
      return type ? json(success(type)) : json({ error: "Not found" }, { status: 404 });
    }),
    http.patch("/api/v0/ticket-types/:id", async ({ params, request }) => {
      const scope = scopeOf(request);
      if (!scope) {
        return json({ error: "Visual scenario scope required for mutation" }, { status: 400 });
      }
      const current = typesFor(request);
      const type = current.find((item) => item.id === params["id"]);
      if (!type) {
        return json({ error: "Not found" }, { status: 404 });
      }
      const patch = (await request.json()) as UpdateTicketTypeRequest;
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
        current.map((item) => (item.id === params["id"] ? updated : item)),
      );
      return json(success(updated));
    }),
    http.get("/api/v0/ticket-fields", ({ request }) =>
      json(success(fieldScenario(request) || typeScenario(request) || dateTimes(request) ? fieldsFor(request) : [])),
    ),
    http.post("/api/v0/ticket-fields", async ({ request }) => {
      if (!fieldScenario(request))
        return json({ error: "Visual scenario scope required for mutation" }, { status: 400 });
      const input = (await request.json()) as CreateTicketFieldRequest;
      const current = fieldsFor(request);
      if (current.some((field) => field.key === input.key)) return json({ error: "Duplicate key" }, { status: 409 });
      const created: Field = {
        id: "00000000-0000-4000-8000-" + String(820 + current.length).padStart(12, "0"),
        key: input.key,
        labels: input.labels,
        dataType: input.dataType,
        status: "ACTIVE",
        publishedOptions: [],
        operators: ["EQ", "NE", "GT", "LT"],
        sortable: true,
        nullable: true,
      };
      scopedFields.set(
        scopeOf(request) ?? "",
        [...current, created].sort((a, b) => a.key.localeCompare(b.key)),
      );
      return json(success(created), { status: 201 });
    }),
    http.get("/api/v0/ticket-fields/:id", ({ params, request }) => {
      if (!fieldScenario(request)) return;
      const field = fieldsFor(request).find((item) => item.id === params["id"]);
      return field ? json(success(field)) : json({ error: "Not found" }, { status: 404 });
    }),
    http.patch("/api/v0/ticket-fields/:id", async ({ params, request }) => {
      if (!fieldScenario(request))
        return json({ error: "Visual scenario scope required for mutation" }, { status: 400 });
      const current = fieldsFor(request);
      const field = current.find((item) => item.id === params["id"]);
      if (!field) return json({ error: "Not found" }, { status: 404 });
      const patch = (await request.json()) as UpdateTicketFieldRequest;
      if (patch.labels?.["en"] === "fixture-access-denied") return json({ error: "Access denied" }, { status: 403 });
      const labels = Object.fromEntries(
        Object.entries({ ...field.labels, ...patch.labels }).filter(([, text]) => text !== null),
      );
      const updated = { ...field, labels, status: patch.status ?? field.status };
      scopedFields.set(
        scopeOf(request) ?? "",
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      return json(success(updated));
    }),
    http.get("/api/v0/users", ({ request }) => listPeople(request, peopleFor(request))),
    http.post("/api/v0/users", async ({ request }) => {
      const scope = scopeOf(request);
      if (!scope) return json({ error: "Visual scenario scope required for mutation" }, { status: 400 });
      const current = peopleFor(request);
      const body = (await request.json()) as CreateUserRequest;
      if (current.some((item) => item.username === body.username)) {
        return json({ error: "Username already in use" }, { status: 409 });
      }
      const created: Person = {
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
    http.get("/api/v0/users/:id/password", ({ params, request }) => {
      const person = peopleFor(request).find((item) => item.id === params["id"]);
      if (!person || person.status !== "ACTIVE" || person.username === "system") {
        return json({ error: "Not found" }, { status: 404 });
      }
      return json({ ...success(null), data: undefined });
    }),
    http.get("/api/v0/users/:id/effective-statements", ({ params, request }) => {
      if (!peopleFor(request).some((item) => item.id === params["id"]))
        return json({ error: "Not found" }, { status: 404 });
      return json(success({ statements: effectiveStatements }));
    }),
    http.get("/api/v0/users/:id", ({ params, request }) => {
      const person = peopleFor(request).find((item) => item.id === params["id"]);
      if (!person) return json({ error: "Not found" }, { status: 404 });
      return json(
        success({
          emails: [person.username + "@example.com"],
          ...person,
          ...(String(params["id"]).endsWith("605")
            ? crowdedAccess()
            : {
                groups: {
                  assigned: [mandatoryGroup, accessReference(groups[1]!), accessReference(groups[0]!)],
                  inherited: [
                    inherited(groups[2]!, { kind: "GROUP", ...groups[1]! }, { kind: "GROUP", ...groups[0]! }),
                  ],
                },
                roles: {
                  assigned: [accessReference(roles[1]!)],
                  inherited: [
                    inherited(roles[0]!, { kind: "ROLE", ...roles[1]! }),
                    inherited(roles[2]!, { kind: "GROUP", ...groups[1]! }),
                    basicUser,
                  ],
                },
              }),
        }),
      );
    }),
    http.patch("/api/v0/users/:id", async ({ params, request }) => {
      const scope = scopeOf(request);
      if (!scope) return json({ error: "Visual scenario scope required for mutation" }, { status: 400 });
      const current = peopleFor(request);
      const target = current.find((item) => item.id === params["id"]);
      if (!target || target.status === "RETAINED") return json({ error: "Not found" }, { status: 404 });
      const changes = (await request.json()) as UpdateUserRequest;
      const updated = { ...target, ...pick(changes, ["firstName", "lastName", "emails"]) };
      updated.displayName = updated.firstName + " " + updated.lastName;
      scopedPeople.set(
        scope,
        current.map((item) => (item === target ? updated : item)),
      );
      return json({ ...success(null), data: undefined });
    }),
    http.delete("/api/v0/users/:id", ({ params, request }) => {
      const scope = scopeOf(request);
      if (!scope) return json({ error: "Visual scenario scope required for mutation" }, { status: 400 });
      const current = peopleFor(request);
      const target = current.find((item) => item.id === params["id"]);
      if (!target) return json({ error: "Not found" }, { status: 404 });
      scopedPeople.set(
        scope,
        current.map((item) =>
          item === target ? { ...item, status: "RETAINED", retainedAt: "2026-12-18T09:00:00Z" } : item,
        ),
      );
      return json({ ...success(null), data: undefined });
    }),
    ...accessHandlers(scopedAccess, {
      kind: "groups",
      items: (access) => access.groups,
      replace: (access, changed) => ({ ...access, groups: changed }),
      detail: groupDetail,
      create: createGroup,
    }),
    ...accessHandlers(scopedAccess, {
      kind: "roles",
      items: (access) => access.roles,
      replace: (access, changed) => ({ ...access, roles: changed }),
      detail: roleDetail,
      create: createRole,
    }),
    http.get("/api/v0/statements", ({ request }) => listAssignable(request, statements)),
    http.get("/api/v0/acl-logs", ({ request }) => {
      const query = new URL(request.url).searchParams;
      const filter = query.get("filterBy") ?? "";
      const allowed = filter.match(/object\.allowed == (true|false)/)?.[1];
      return json(
        pageOf(
          aclLog.entries.filter((entry) => !allowed || String(entry.allowed) === allowed),
          query,
        ),
      );
    }),
    http.get("/api/v0/acl-logs/:id/statements", ({ params, request }) => {
      const query = new URL(request.url).searchParams;
      const scope = query.get("filterBy")?.match(/object\.scope == "(\w+)"/)?.[1];
      return json(pageOf(aclLog.statements(String(params["id"]), query.get("tookPart") === "true", scope), query));
    }),
    http.get("/api/v0/acl-logs/:id", ({ params }) => {
      const detail = aclLog.detail(String(params["id"]));
      return detail ? json(success(detail)) : json({ error: "Not found" }, { status: 404 });
    }),
    http.get("/api/v0/statement-playground/operations", () => json(success(playgroundOperations))),
    http.post("/api/v0/statement-playground/runs", async ({ request }) =>
      json(success(runPlayground((await request.json()) as RunStatementPlaygroundRequest, roles[1]!, groups[1]!))),
    ),
    http.get("/api/v0/configuration", () => json(success({ retention: { user: "P90D" } }))),
    http.get("/api/v0/audit/user/logs", ({ request }) => json(pageOf([], new URL(request.url).searchParams))),
    http.get("/api/v0/ticket-types/:id/templates", ({ params, request }) =>
      json(success(templatesFor(request, params["id"]))),
    ),
    http.post("/api/v0/ticket-types/:id/templates", async ({ params, request }) => {
      if (!typeScenario(request))
        return json({ error: "Visual scenario scope required for mutation" }, { status: 400 });
      const input = (await request.json()) as CreateTicketTemplateRequest;
      const previous = templatesFor(request, params["id"]);
      const active = previous.find((version) => version.status === "ACTIVE");
      if (active?.id !== input.expectedTemplateVersionId) return json({ error: "Stale version" }, { status: 409 });
      const activated: TicketTemplateVersion & { activatedAt: string } = {
        id: "00000000-0000-4000-8000-" + String(220 + previous.length).padStart(12, "0"),
        version: (active.version ?? 0) + 1,
        status: "ACTIVE",
        activatedAt: "2026-12-23T09:30:00Z",
        fields: resolvedFields(input.fields),
      };
      scopedTemplates.set(scopeOf(request) ?? "", [
        ...previous.map((version): TicketTemplateVersion =>
          version === active ? { ...version, status: "SUPERSEDED", supersededAt: activated.activatedAt } : version,
        ),
        activated,
      ]);
      scopedTypes.set(
        scopeOf(request) ?? "",
        typesFor(request).map((type) => (type.id === params["id"] ? { ...type, currentTemplate: activated } : type)),
      );
      return json(success(activated), { status: 201 });
    }),
    http.get("/api/v0/ticket-types/:id/templates/:versionId", ({ params, request }) => {
      const template = templatesFor(request, params["id"]).find((version) => version.id === params["versionId"]);
      return template ? json(success(template)) : json({ error: "Not found" }, { status: 404 });
    }),
    http.get("/api/v0/tickets/:id", ({ params, request }) => {
      const ticket = ticketsFor(request).find((item) => item.id === params["id"]);
      const current = typesFor(request).find((item) => item.id === ticket?.ticketTypeId)?.currentTemplate;
      const template = ticket?.templateVersionId === historicalTemplate.id ? historicalTemplate : current;
      return ticket && template ? json(success({ ticket, template })) : json({ error: "Not found" }, { status: 404 });
    }),
    http.get("/api/v0/tickets/:id/history", ({ request }) => {
      const searchParams = new URL(request.url).searchParams;
      const linh = { id: "00000000-0000-4000-8000-000000000011", username: "linh.tran", type: "USER" } as const;
      const minh = { id: "00000000-0000-4000-8000-000000000012", username: "minh.pham", type: "USER" } as const;
      const phong = { id: "00000000-0000-4000-8000-000000000013", username: "phong.nguyen", type: "USER" } as const;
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
      const events: HistoryEvent[] = [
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
      const ticket = current.find((item) => item.id === params["id"]);
      if (!ticket) {
        return json({ error: "Not found" }, { status: 404 });
      }
      const patch = (await request.json()) as UpdateTicketRequest;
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
        current.map((item) => (item.id === params["id"] ? updated : item)),
      );
      return json(success(updated));
    }),
  ];
}

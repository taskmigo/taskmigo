import type { GroupInfo, RoleInfo, TicketInfo, TicketTypeInfo, UserInfo } from "#/generated/models.ts";
import type { TicketListResponse } from "./contract.ts";

// The contract leaves every property of an answer optional. The fixtures always have them.
export type Ticket = Required<TicketInfo>;
export type TicketType = Required<TicketTypeInfo>;
export type Person = Required<Omit<UserInfo, "retainedAt" | "emails">> & Pick<UserInfo, "retainedAt" | "emails">;

const instant = "2026-12-06T10:00:00Z";
const userId = "00000000-0000-4000-8000-000000000001";
const id = (number: number) => "00000000-0000-4000-8000-" + String(number).padStart(12, "0");

const typeAppearances = [
  { name: "Bug", color: "oklch(0.637 0.237 25.331)", icon: "BUG" },
  { name: "Requirement", color: "oklch(0.623 0.214 259.815)", icon: "FILE_TEXT" },
  { name: "Story", color: "oklch(0.696 0.17 162.48)", icon: "BOOK_OPEN" },
  { name: "Task", color: "oklch(0.55 0 0)", icon: "TICKET" },
] satisfies Pick<TicketType, "name" | "color" | "icon">[];

export const types = typeAppearances.map(({ name, color, icon }, index): TicketType => ({
  id: id(100 + index),
  key: name.toLowerCase(),
  name,
  status: "ACTIVE",
  color,
  icon,
  createdAt: instant,
  updatedAt: instant,
  currentTemplate: {
    id: id(200 + index),
    version: 1,
    status: "ACTIVE",
    fields: [
      {
        fieldId: id(500),
        key: "description",
        labels: { en: "Description" },
        dataType: "STRING",
        required: false,
        constraints: {},
      },
    ],
    activatedAt: instant,
  },
}));

const titles = [
  ["Login error message is difficult to understand", "In progress", 0, 6],
  ["Define acceptance criteria for ticket creation", "Open", 1, 6],
  ["Create a new ticket from a template", "In review", 2, 5],
  ["Prepare the release checklist", "Open", 3, 5],
  ["Fix validation for a required date field", "Resolved", 0, 4],
  ["Document approval rules for tickets", "Open", 1, 4],
  ["Review workspace accessibility", "In progress", 3, 3],
  ["Improve the ticket search experience", "In review", 2, 2],
] as const;

export const historicalTemplate = {
  id: id(210),
  version: 1,
  status: "SUPERSEDED",
  activatedAt: instant,
  supersededAt: instant,
  fields: [
    {
      fieldId: id(500),
      key: "description",
      labels: { en: "Description" },
      dataType: "STRING",
      required: false,
      constraints: {},
    },
    {
      fieldId: id(501),
      key: "legacyEstimate",
      labels: { en: "Legacy estimate" },
      dataType: "NUMBER",
      required: false,
      constraints: {},
    },
    {
      fieldId: id(502),
      key: "legacyFlag",
      labels: { en: "Legacy flag" },
      dataType: "BOOLEAN",
      required: false,
      constraints: {},
    },
    {
      fieldId: id(503),
      key: "legacySeverity",
      labels: { en: "Legacy severity" },
      dataType: "ENUM",
      required: false,
      constraints: {
        options: [
          { key: "low", labels: { en: "Low" } },
          { key: "high", labels: { en: "High" } },
        ],
      },
    },
  ],
} satisfies NonNullable<TicketType["currentTemplate"]>;

export const tickets: Ticket[] = titles.map(([title, status, type, day], index) => ({
  id: id(300 + index),
  ticketTypeId: id(100 + type),
  templateVersionId: id(200 + type),
  title,
  status,
  createdBy: userId,
  createdAt: "2026-12-01T10:00:00Z",
  updatedAt: "2026-12-0" + day + "T10:00:00Z",
  customFields: {},
}));

// Keep historical schema fixtures isolated from the existing workspace and Type-management cases.
export const historicalTypes = types.map((type): TicketType =>
  type.id === id(100)
    ? {
        ...type,
        currentTemplate: {
          ...type.currentTemplate,
          version: 2,
          fields: [
            ...(type.currentTemplate.fields ?? []),
            {
              fieldId: id(504),
              key: "requiredFlag",
              labels: { en: "Required flag" },
              dataType: "BOOLEAN",
              required: true,
              constraints: {},
            },
          ],
        },
      }
    : type,
);

export const historicalTickets = tickets.map((ticket): Ticket =>
  ticket.id === id(300)
    ? {
        ...ticket,
        templateVersionId: historicalTemplate.id,
        customFields: {
          description: "Historical description",
          legacyEstimate: 0,
          legacyFlag: false,
          legacySeverity: "low",
        },
      }
    : ticket,
);

export const execution = { startedAt: instant, duration: 1 };

export function success<T>(data: T) {
  return {
    success: true,
    statusCode: 200,
    message: { code: "OK", text: "OK" },
    error: null,
    meta: { execution },
    data,
  };
}

export function ticketList(data: Ticket[], page: number, pageSize: number, total: number) {
  // The snapshot currently combines type:null and an Error object $ref. Validate the rest
  // against the generated contract; real successful responses have a null error.
  const response = {
    ...success(data),
    meta: {
      execution,
      pagination: {
        type: "offset" as const,
        offset: { currentPage: page, pageSize, totalItems: total, totalPages: Math.ceil(total / pageSize) },
      },
    },
  } satisfies Omit<TicketListResponse, "error"> & { error: null };
  return response;
}

export function pageOf<T>(data: T[], query: URLSearchParams) {
  const page = Number(query.get("page") ?? "1");
  const pageSize = Number(query.get("pageSize") ?? "20");
  return {
    ...success(data.slice((page - 1) * pageSize, page * pageSize)),
    meta: {
      execution,
      pagination: {
        type: "offset" as const,
        offset: { currentPage: page, pageSize, totalItems: data.length, totalPages: Math.ceil(data.length / pageSize) },
      },
    },
  };
}

const person = (
  number: number,
  firstName: string,
  lastName: string,
  username: string,
  status: Person["status"],
  retainedAt?: string,
): Person => ({
  id: id(number),
  username,
  firstName,
  lastName,
  displayName: firstName + " " + lastName,
  status,
  ...(retainedAt ? { retainedAt } : {}),
});

/** The signed-in User first, then the directory. The real API never lists the signed-in User. */
export const signedInUserId = userId;
export const people: Person[] = [
  {
    id: userId,
    username: "preview",
    firstName: "Preview",
    lastName: "User",
    displayName: "Preview User",
    status: "ACTIVE",
  },
  person(601, "Ada", "Lovelace", "ada.lovelace", "ACTIVE"),
  person(602, "Alan", "Turing", "alan.turing", "ACTIVE"),
  person(603, "Barbara", "Liskov", "barbara.liskov", "ACTIVE"),
  person(604, "Dennis", "Ritchie", "dennis.ritchie", "RETAINED", "2026-12-01T09:00:00Z"),
  person(605, "Grace", "Hopper", "grace.hopper", "SUSPENDED"),
  person(606, "Linus", "Torvalds", "linus.torvalds", "DISABLED"),
  person(607, "Margaret", "Hamilton", "margaret.hamilton", "ACTIVE"),
];
export const groups = [
  {
    id: id(401),
    code: "PRODUCT",
    displayName: "Product team",
    description: "Cross-functional product team",
    managed: false,
    children: [],
  },
  {
    id: id(403),
    code: "ENGINEERING",
    displayName: "Engineering",
    description: "Builds the product",
    managed: false,
    children: [],
  },
  {
    id: id(404),
    code: "SUPPORT",
    displayName: "Customer support",
    description: "Helps customers",
    managed: false,
    children: [],
  },
] satisfies GroupInfo[];
export const roles = [
  { id: id(402), code: "MEMBER", displayName: "Member", description: "Workspace member", managed: false, children: [] },
  {
    id: id(405),
    code: "DEVELOPER",
    displayName: "Developer",
    description: "Works on tickets",
    managed: false,
    children: [],
  },
  {
    id: id(406),
    code: "REVIEWER",
    displayName: "Reviewer",
    description: "Reviews changes",
    managed: false,
    children: [],
  },
] satisfies RoleInfo[];

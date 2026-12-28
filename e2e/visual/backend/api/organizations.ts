import type {
  GroupInfo,
  HistoryEvent,
  OrganizationInfo,
  RoleInfo,
  ScopedGrantHolder,
  ScopedUserGrants,
  StatementInfo,
} from "../../../generated/models.js";

const id = (value: number) => "00000000-0000-4000-8000-" + String(value).padStart(12, "0");

const organization = (
  value: number,
  key: string,
  name: string,
  parentId?: string,
  archivedAt?: string,
): OrganizationInfo => ({
  id: id(value),
  key,
  name,
  ...(parentId && { parentId }),
  status: archivedAt ? "ARCHIVED" : "ACTIVE",
  createdAt: "2026-10-01T09:00:00Z",
  ...(archivedAt && { archivedAt }),
});

/** Five levels, a name with every one of its 200 characters, and an archived company. */
export const organizations: OrganizationInfo[] = [
  { ...organization(0, "default", "Default Organization"), id: "00000000-0000-5000-8000-000000000001" },
  organization(901, "nam-phong-group", "Nam Phong Group"),
  organization(902, "nam-phong-logistics", "Nam Phong Logistics", id(901)),
  organization(903, "logistics-south", "Southern Region", id(902)),
  organization(904, "logistics-can-tho", "Cần Thơ Branch", id(903)),
  organization(905, "can-tho-warehouse", "Warehouse and Cold Storage", id(904)),
  organization(
    906,
    "nam-phong-research",
    "Nam Phong Research and Development of Sustainable Packaging, Materials and Transport Solutions for " +
      "Agricultural and Aquatic Products of the Mekong Delta and Neighbouring Provinces in Southern Vietnam.",
    id(901),
  ),
  organization(907, "nam-phong-retail", "Nam Phong Retail", id(901), "2026-11-20T08:30:00Z"),
  organization(908, "robin-studio", "Robin Studio"),
];

const event = (
  value: number,
  occurredAt: string,
  changes: NonNullable<HistoryEvent["changes"]>,
  operation: HistoryEvent["operation"] = "UPDATE",
): HistoryEvent => ({
  id: id(950 + value),
  operation,
  actor: { id: id(601), username: "ada.lovelace", type: "USER" },
  occurredAt,
  changes,
});

/** What happened to the archived company, newest first like the server. */
export const organizationHistory: HistoryEvent[] = [
  event(1, "2026-11-20T08:30:00Z", [{ field: "status", before: "ACTIVE", after: "ARCHIVED", sensitive: false }]),
  event(2, "2026-11-03T02:15:00Z", [{ field: "parentId", before: null, after: id(901), sensitive: false }]),
  event(3, "2026-10-12T07:40:00Z", [
    { field: "name", before: "Phong Phú Retail", after: "Nam Phong Retail", sensitive: false },
  ]),
  event(
    4,
    "2026-10-01T09:00:00Z",
    [
      { field: "key", before: null, after: "nam-phong-retail", sensitive: false },
      { field: "name", before: null, after: "Phong Phú Retail", sensitive: false },
    ],
    "CREATE",
  ),
];

const named = (value: number, code: string, displayName: string, description: string, managed = false) => ({
  id: id(value),
  code,
  displayName,
  description,
  managed,
});

const support = named(961, "support-team", "Support team", "Answers customers of the logistics companies");
const planners = named(962, "route-planners", "Route planners", "Plans transport for the Southern Region");
const administrator = named(
  971,
  "organization-administrator",
  "Organization Administrator",
  "Every operation in the organization",
  true,
);
const agent = named(972, "ticket-agent", "Ticket agent", "Creates and changes tickets");
const reader = named(973, "ticket-reader", "Ticket reader", "Reads tickets");

const statement = (value: number, code: string, description: string, effect: "ALLOW" | "DENY" = "ALLOW") => ({
  id: id(value),
  code,
  description,
  effect,
  scope: "REQUEST" as const,
  target: { api: { method: "GET", path: "/api/v0/tickets" } },
  policy: "return true;",
  appliesTo: { kind: "ORGANIZATION" as const, organizationId: id(902) },
});

/** Groups, Roles and access rules of one Organization. */
export const organizationAccess: { groups: GroupInfo[]; roles: RoleInfo[]; statements: StatementInfo[] } = {
  groups: [planners, support],
  roles: [administrator, agent, reader],
  statements: [
    statement(981, "ticket_read_request", "Lets a person read tickets."),
    statement(982, "ticket_change_request", "Lets a person create and change tickets."),
    statement(983, "ticket_type_change_deny", "Keeps ticket types as they are.", "DENY"),
  ],
};

const reference = ({ id, code, displayName }: typeof support) => ({ id, code, displayName });

const holder = (
  value: number,
  username: string,
  displayName: string,
  groups: (typeof support)[],
  roles: (typeof support)[],
): ScopedGrantHolder => ({
  userId: id(value),
  username,
  displayName,
  groups: groups.map((group) => reference(group)),
  roles: roles.map((role) => reference(role)),
});

/** The people with access in the Organization, with one who has a lot. */
export const grantHolders = [
  holder(601, "ada.lovelace", "Ada Lovelace", [], [administrator]),
  holder(602, "alan.turing", "Alan Turing", [support, planners], [reader]),
  holder(607, "margaret.hamilton", "Margaret Hamilton", [support], []),
];

/** Members of the Support team are Ticket agents too. */
export function grantsOf(userId: string): ScopedUserGrants {
  const held = grantHolders.find((other) => other.userId === userId);
  const inSupport = held?.groups?.some((group) => group.id === support.id);

  return {
    userId,
    groups: { assigned: held?.groups ?? [], inherited: [] },
    roles: {
      assigned: held?.roles ?? [],
      inherited: inSupport
        ? [{ ...reference(agent), via: [{ kind: "GROUP", id: support.id, displayName: support.displayName }] }]
        : [],
    },
  };
}

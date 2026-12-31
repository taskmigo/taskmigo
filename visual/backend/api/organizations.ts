import type {
  AvailableProject,
  DirectoryPerson,
  DirectoryProject,
  DirectorySource,
  GroupInfo,
  HistoryEvent,
  OrganizationInfo,
  OrganizationPerson,
  OrganizationPersonSummary,
  ProjectInfo,
  ProjectMember,
  ProjectInvitationReceived,
  ProjectMemberSummary,
  ProjectOrganization,
  RoleInfo,
  ScopedGrantHolder,
  ScopedUserGrants,
  StatementInfo,
} from "#/generated/models.ts";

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

const [ada, alan, margaret] = grantHolders;

/** The people of the Organization: members, one who has left, one still to come and one who only has access. */
export const organizationPeople: OrganizationPersonSummary[] = [
  { ...ada!, membership: "CURRENT", engagements: ["EMPLOYEE"] },
  { ...alan!, membership: "CURRENT", engagements: ["CONTRACTOR", "GUEST"] },
  {
    userId: id(603),
    username: "grace.hopper",
    displayName: "Grace Hopper",
    membership: "UPCOMING",
    engagements: [],
    groups: [],
    roles: [],
  },
  { ...margaret!, membership: "ENDED", engagements: ["PARTNER"] },
];

/** One record of each state, so that every part of the cards is shown. */
export function organizationPerson(userId: string): OrganizationPerson {
  const person = organizationPeople.find((other) => other.userId === userId) ?? organizationPeople[0]!;

  return {
    userId: person.userId!,
    username: person.username!,
    displayName: person.displayName!,
    memberships: [
      { id: id(961), startDate: "2026-03-01", state: "CURRENT", version: 0 },
      { id: id(962), startDate: "2024-01-01", endDate: "2025-06-30", state: "ENDED", version: 1 },
    ],
    engagements: [
      { id: id(971), engagementType: "PARTNER", startDate: "2099-01-01", state: "UPCOMING", version: 0 },
      { id: id(972), engagementType: "CONTRACTOR", startDate: "2026-03-01", state: "CURRENT", version: 0 },
    ],
  };
}

const logistics = { id: id(902), key: "nam-phong-logistics", name: "Nam Phong Logistics" };

const participant = (value: number, key: string, name: string, role: NonNullable<ProjectOrganization["role"]>) => ({
  id: id(value),
  key,
  name,
  role,
  archived: false,
});

const project = (
  value: number,
  key: string,
  name: string,
  archivedAt?: string,
  others: ProjectOrganization[] = [],
): ProjectInfo => ({
  id: id(value),
  organizationId: logistics.id,
  key,
  name,
  status: archivedAt ? "ARCHIVED" : "ACTIVE",
  createdAt: "2026-10-05T09:00:00Z",
  ...(archivedAt && { archivedAt }),
  role: "OWNER",
  organizations: [participant(902, logistics.key, logistics.name, "OWNER"), ...others],
});

/**
 * One the account works in, which two Organizations share, one it only manages, and an archived one with a name that
 * does not fit one line.
 */
export const projects: ProjectInfo[] = [
  project(981, "customer-website", "Customer website", undefined, [
    participant(908, "robin-studio", "Robin Studio", "CONTRIBUTOR"),
  ]),
  project(982, "driver-app", "Driver application"),
  project(
    983,
    "warehouse-pilot",
    "Pilot of the warehouse scanners for chilled and frozen goods in Cần Thơ and the Southern Region",
    "2026-11-18T03:00:00Z",
  ),
];

/** An invitation that waits for an answer of the logistics company. */
export const projectInvitations: ProjectInvitationReceived[] = [
  {
    id: id(991),
    role: "OWNER",
    project: { id: id(984), key: "delta-cold-chain", name: "Delta cold chain" },
    owners: [participant(901, "nam-phong-group", "Nam Phong Group", "OWNER")],
    createdAt: "2026-11-21T04:00:00Z",
  },
];

export const availableProjects: AvailableProject[] = [projects[0]!, projects[2]!].map((item) => ({
  id: item.id!,
  key: item.key!,
  name: item.name!,
  status: item.status!,
  organization: logistics,
}));

export const projectMembers: ProjectMemberSummary[] = organizationPeople.map(
  ({ userId, username, displayName, membership }) => ({
    userId: userId!,
    username: username!,
    displayName: displayName!,
    membership: membership!,
    // Two on one person, with long names, so that the column shows how it wraps.
    represents: userId === alan!.userId ? [logistics, research()] : [],
  }),
);

/** The Organization with the longest possible name, so that the screens show how it wraps. */
function research() {
  const { id: organizationId, key, name } = organizations.find((item) => item.id === id(906))!;

  return { id: organizationId!, key: key!, name: name! };
}

/** One record of each state, so that every part of the card is shown. */
export function projectMember(userId: string): ProjectMember {
  const { username, displayName, memberships } = organizationPerson(userId);
  const current = memberships![0]!.id!;

  return {
    userId,
    username: username!,
    displayName: displayName!,
    memberships: [
      { id: id(984), startDate: "2099-01-01", state: "UPCOMING", version: 0 },
      ...memberships!.map((record) => ({ ...record })),
    ],
    representations: [
      {
        id: id(985),
        membershipId: id(984),
        organizationId: id(908),
        startDate: "2099-01-01",
        state: "UPCOMING",
        version: 0,
      },
      {
        id: id(986),
        membershipId: current,
        organizationId: id(902),
        startDate: "2026-03-01",
        state: "CURRENT",
        version: 0,
      },
      {
        id: id(988),
        membershipId: current,
        organizationId: id(906),
        startDate: "2026-02-01",
        state: "CURRENT",
        version: 0,
      },
      {
        id: id(987),
        membershipId: current,
        organizationId: id(905),
        startDate: "2024-01-01",
        endDate: "2025-06-30",
        state: "ENDED",
        version: 1,
      },
    ],
    organizations: [
      {
        id: id(905),
        key: "can-tho-warehouse",
        name: "Warehouse and Cold Storage",
        participating: false,
        archived: false,
      },
      { ...logistics, participating: true, archived: false },
      { ...research(), participating: true, archived: false },
      { id: id(908), key: "robin-studio", name: "Robin Studio", participating: true, archived: false },
    ],
  };
}

const source = (value: number): DirectorySource => {
  const { key, name, status } = organizations.find((item) => item.id === id(value))!;

  return { id: id(value), key: key!, name: name!, archived: status === "ARCHIVED" };
};

const through = (type: "MEMBERSHIP" | "EMPLOYEE" | "CONTRACTOR", value: number, direct = false) => ({
  type,
  organizations: [source(value)],
  represents: [],
  direct,
});

/** The Organizations of the directory of the group, the longest name and the archived company among them. */
export const directorySources: DirectorySource[] = [901, 902, 906, 907].map(source);

/** Somebody of the group itself, and somebody who is only below it with several long sources. */
export const directoryPeople: DirectoryPerson[] = [
  {
    userId: id(601),
    username: "ada.lovelace",
    displayName: "Ada Lovelace",
    direct: true,
    relationships: [through("EMPLOYEE", 901, true), through("MEMBERSHIP", 901, true), through("MEMBERSHIP", 902)],
  },
  {
    userId: id(602),
    username: "grace.hopper",
    displayName: "Grace Hopper",
    direct: false,
    relationships: [
      through("CONTRACTOR", 906),
      {
        type: "PROJECT_MEMBER",
        project: { id: id(983), key: projects[2]!.key!, name: projects[2]!.name!, archived: true },
        organizations: [source(902), source(906), source(907)],
        represents: [source(906)],
        direct: false,
      },
    ],
  },
];

export const directoryProjects: DirectoryProject[] = [
  {
    id: id(983),
    key: projects[2]!.key!,
    name: projects[2]!.name!,
    archived: true,
    organizations: [
      { organization: source(902), role: "OWNER", direct: false },
      { organization: source(906), role: "CONTRIBUTOR", direct: false },
      { organization: source(907), role: "CONTRIBUTOR", direct: false },
    ],
  },
  {
    id: id(981),
    key: "customer-website",
    name: "Customer website",
    archived: false,
    organizations: [{ organization: source(901), role: "OWNER", direct: true }],
  },
];

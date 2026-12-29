import type {
  CreateGroupRequest,
  CreateRoleRequest,
  GroupDetail,
  GroupInfo,
  RoleDetail,
  RoleInfo,
  StatementInfo,
  UpdateGroupRequest,
  UpdateRoleRequest,
} from "#/generated/models.ts";

const id = (number: number) => "00000000-0000-4000-8000-" + String(number).padStart(12, "0");

export type Resource = {
  id: string;
  code: string;
  displayName: string;
  description?: string;
  managed: boolean;
  mandatory?: boolean;
};
export type Group = Resource & { groupIds: string[]; roleIds: string[] };
export type Role = Resource & { roleIds: string[]; statementIds: string[] };
type Statement = Required<Pick<StatementInfo, "id" | "code" | "description" | "effect" | "scope">>;
type Source = { kind: "GROUP" | "ROLE"; id: string; displayName: string };
type Named = { id: string; displayName: string };

/** One set of Groups, Roles and Statements; every scenario that changes them works on its own copy. */
export type AccessResources = { groups: Group[]; roles: Role[] };

export const statements = [
  ["ticket_create_request", "Lets a person create Tickets."],
  ["ticket_update_object_allow", "Allows updating Ticket objects."],
  ["ticket_history_object_creator", "Allows only the creator of a Ticket to view its history."],
  ["ticket_type_list_request", "Lets a person open the list of Ticket Types."],
  ["ticket_delete_deny_resolved", "Prevents deleting a Ticket that is already resolved.", "DENY"],
  [
    "user_list_hide_self",
    "Hides the signed-in User from the users API so People never lists the account in use.",
    "DENY",
  ],
].map(([code, description, effect], index): Statement => ({
  id: id(1101 + index),
  code: code ?? "",
  description: description ?? "",
  effect: effect === "DENY" ? "DENY" : "ALLOW",
  scope: code?.endsWith("_request") ? "REQUEST" : "OBJECT",
}));

const links: Record<string, { groupIds?: string[]; roleIds?: string[]; statementIds?: string[] }> = {
  PRODUCT: { groupIds: [id(403)], roleIds: [id(402)] },
  ENGINEERING: { groupIds: [id(404)], roleIds: [id(405)] },
  SUPPORT: { roleIds: [id(402), id(406)] },
  MEMBER: { statementIds: [id(1101), id(1104)] },
  DEVELOPER: { roleIds: [id(402)], statementIds: [id(1102), id(1103), id(1105)] },
  REVIEWER: { roleIds: [id(405)] },
};

const resource = ({
  id = "",
  code = "",
  displayName = "",
  description = "",
  managed = false,
}: Partial<Resource>): Resource => ({
  id,
  code,
  displayName,
  description,
  managed,
});

export const installedGroup: Group = {
  ...resource({
    id: id(407),
    code: "GLOBAL",
    displayName: "Global",
    description: "Everyone in the workspace",
    managed: true,
  }),
  mandatory: true,
  groupIds: [],
  roleIds: [id(408)],
};
export const installedRole: Role = {
  ...resource({
    id: id(408),
    code: "BASIC_USER",
    displayName: "Basic User",
    description: "What every signed-in person may do",
    managed: true,
  }),
  roleIds: [],
  statementIds: [id(1104), id(1106)],
};

export const initialAccess = (groups: GroupInfo[], roles: RoleInfo[]): AccessResources => ({
  groups: [
    ...groups.map((group) => ({ ...resource(group), groupIds: [], roleIds: [], ...links[group.code ?? ""] })),
    installedGroup,
  ],
  roles: [
    ...roles.map((role) => ({ ...resource(role), roleIds: [], statementIds: [], ...links[role.code ?? ""] })),
    installedRole,
  ],
});

function byId<T extends { id: string }>(items: readonly T[], ids: readonly string[]) {
  const wanted = new Set(ids);
  return items.filter((item) => wanted.has(item.id));
}

/** Every descendant of one item, without the item itself. */
function descendants<T extends { id: string }>(items: readonly T[], root: T, children: (item: T) => string[]) {
  const found = new Set<T>();
  const visit = (item: T) => {
    for (const child of byId(items, children(item))) {
      if (child !== root && !found.has(child)) {
        found.add(child);
        visit(child);
      }
    }
  };
  visit(root);

  return [...found];
}

const reference = ({ id, code, displayName }: Resource) => ({ id, code, displayName });
const source = (kind: Source["kind"], { id, displayName }: Named): Source => ({ kind, id, displayName });

/** Splits what the sources lead to into direct assignments and entries that are only inherited. */
function split<T extends { id: string }, R>(
  all: readonly T[],
  assignedIds: readonly string[],
  sources: { via: Source; ids: readonly string[] }[],
  present: (item: T) => R,
) {
  const assigned = new Set(assignedIds);
  const leads = sources.map(({ via, ids }) => ({ via, ids: new Set(ids) }));

  return {
    assigned: byId(all, assignedIds).map(present),
    inherited: all
      .filter((item) => !assigned.has(item.id))
      .map((item) => ({
        ...present(item),
        via: leads.filter(({ ids }) => ids.has(item.id)).map(({ via }) => via),
      }))
      .filter(({ via }) => via.length > 0),
  };
}

const roleFamily = (access: AccessResources, role: Role) => [
  role,
  ...descendants(access.roles, role, (item) => item.roleIds),
];
const ids = (items: readonly { id: string }[]) => items.map((item) => item.id);

export function groupDetail(access: AccessResources, group: Group): GroupDetail {
  const family = (item: Group) => [item, ...descendants(access.groups, item, (child) => child.groupIds)];
  const childGroups = byId(access.groups, group.groupIds);
  const rolesOf = (items: Group[]) =>
    items.flatMap((item) => byId(access.roles, item.roleIds).flatMap((role) => roleFamily(access, role)));

  return {
    ...resource(group),
    groups: split(
      access.groups,
      group.groupIds,
      childGroups.map((child) => ({ via: source("GROUP", child), ids: ids(family(child)) })),
      reference,
    ),
    roles: split(
      access.roles,
      group.roleIds,
      [
        ...childGroups.map((child) => ({ via: source("GROUP", child), ids: ids(rolesOf(family(child))) })),
        ...byId(access.roles, group.roleIds).map((role) => ({
          via: source("ROLE", role),
          ids: ids(roleFamily(access, role)),
        })),
      ],
      reference,
    ),
  };
}

export function roleDetail(access: AccessResources, role: Role): RoleDetail {
  const children = byId(access.roles, role.roleIds);

  return {
    ...resource(role),
    roles: split(
      access.roles,
      role.roleIds,
      children.map((child) => ({ via: source("ROLE", child), ids: ids(roleFamily(access, child)) })),
      reference,
    ),
    statements: split(
      statements,
      role.statementIds,
      children.map((child) => ({
        via: source("ROLE", child),
        ids: roleFamily(access, child).flatMap((item) => item.statementIds),
      })),
      ({ id, code, description, effect }) => ({ id, code, description, effect }),
    ),
  };
}

export const createGroup = (body: CreateGroupRequest, number: number): Group => ({
  ...resource({ ...body, id: id(1200 + number) }),
  groupIds: body.groupIds ?? [],
  roleIds: body.roleIds ?? [],
});

export const createRole = (body: CreateRoleRequest, number: number): Role => ({
  ...resource({ ...body, id: id(1300 + number) }),
  roleIds: body.roleIds ?? [],
  statementIds: body.statementIds ?? [],
});

export const change = <T extends Resource>(item: T, body: UpdateGroupRequest | UpdateRoleRequest): T => ({
  ...item,
  ...body,
});

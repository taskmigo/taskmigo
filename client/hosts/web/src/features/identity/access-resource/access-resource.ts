import type { SdkClient } from "@taskmigo/sdk";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { editGroupPath, editRolePath, groupPath, rolePath, routes } from "#/routes.ts";
import type { AccessEntry, AccessKind, InheritedEntry } from "../AccessList.tsx";
import type { AssignmentKind } from "../AssignmentPicker.tsx";

/** Groups and Roles are managed on the same screens: both have a profile and two kinds of assignments. */
export type AccessResourceKind = "groups" | "roles";

export const accessResources = {
  groups: {
    list: routes.groups,
    create: routes.newGroup,
    detail: groupPath,
    edit: editGroupPath,
    assignments: ["groups", "roles"],
  },
  roles: {
    list: routes.roles,
    create: routes.newRole,
    detail: rolePath,
    edit: editRolePath,
    assignments: ["roles", "statements"],
  },
} as const satisfies Record<AccessResourceKind, { assignments: readonly AssignmentKind[]; [part: string]: unknown }>;

export const accessKinds = { groups: "group", roles: "role", statements: "statement" } as const satisfies Record<
  AssignmentKind,
  AccessKind
>;

export type Assignments = Record<AssignmentKind, readonly AccessEntry[]>;

export interface AccessResource {
  code: string;
  displayName: string;
  description: string;
  managed: boolean;
  assigned: Assignments;
  inherited: Record<AssignmentKind, readonly InheritedEntry[]>;
}

const nothing = { groups: [], roles: [], statements: [] };

type Profile = {
  code?: string | null | undefined;
  displayName?: string | null | undefined;
  description?: string | null | undefined;
  managed?: boolean | null | undefined;
};

const profile = ({ code, displayName, description, managed }: Profile) => ({
  code: code ?? "",
  displayName: displayName ?? code ?? "",
  description: description ?? "",
  managed: managed ?? false,
});

/** Reads one Group or Role in the shape that the shared screens use. */
export async function readAccessResource(
  sdk: SdkClient,
  kind: AccessResourceKind,
  id: string,
  signal: AbortSignal,
): Promise<AccessResource> {
  if (kind === "groups") {
    const { data } = unwrapSdkResult(await sdk.groups.get({ id }, { signal }));

    return {
      ...profile(data),
      assigned: { ...nothing, groups: data.groups.assigned, roles: data.roles.assigned },
      inherited: { ...nothing, groups: data.groups.inherited, roles: data.roles.inherited },
    };
  }

  const { data } = unwrapSdkResult(await sdk.roles.get({ id }, { signal }));

  // A Statement has no display name; its code names it.
  return {
    ...profile(data),
    assigned: {
      ...nothing,
      roles: data.roles.assigned,
      statements: data.statements.assigned.map((item) => ({ ...item, displayName: item.code })),
    },
    inherited: {
      ...nothing,
      roles: data.roles.inherited,
      statements: data.statements.inherited.map((item) => ({ ...item, displayName: item.code })),
    },
  };
}

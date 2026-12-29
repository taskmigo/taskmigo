"use client";

import { createContext, use } from "react";
import { accessResourceParts } from "#/features/shared/ui-access/actions.ts";
import { useWorkPath } from "#/internal/runtime/organization/work-organization.ts";
import { editGroupPath, editRolePath, groupPath, rolePath, routes } from "#/routes.ts";
import type { AccessResourceKind } from "./access-resource.ts";

/** Whose Groups, Roles and access rules the pages show. */
export interface AccessPlace {
  /** Missing for those of the Instance. */
  readonly organizationId?: string | undefined;
  /** Nobody changes the access rules of an archived Organization. */
  readonly readOnly: boolean;
}

export const AccessPlaceContext = createContext<AccessPlace>({ readOnly: false });

export function useAccessPlace() {
  return use(AccessPlaceContext);
}

const instancePaths = {
  groups: { list: routes.groups, create: routes.newGroup, detail: groupPath, edit: editGroupPath },
  roles: { list: routes.roles, create: routes.newRole, detail: rolePath, edit: editRolePath },
};

const organizationPaths = {
  groups: { list: routes.organizationGroups, create: routes.newOrganizationGroup },
  roles: { list: routes.organizationRoles, create: routes.newOrganizationRole },
};

/** The addresses of the screens of a kind in the current place. */
export function useAccessResourcePaths(kind: AccessResourceKind) {
  const workPath = useWorkPath();

  if (useAccessPlace().organizationId === undefined) {
    return instancePaths[kind];
  }
  const { list, create } = organizationPaths[kind];
  const detail = (id: string) => `${list}/${encodeURIComponent(id)}`;

  return {
    list: workPath(list),
    create: workPath(create),
    detail: (id: string) => workPath(detail(id)),
    edit: (id: string) => workPath(detail(id) + "/edit"),
  };
}

/** The protected parts of the screens of a kind in the current place. */
export function useAccessResourceParts(kind: AccessResourceKind) {
  return accessResourceParts[useAccessPlace().organizationId === undefined ? "instance" : "organization"][kind];
}

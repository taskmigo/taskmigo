"use client";

import { useWorkspaceAccess } from "#/app/_layouts/workspace/WorkspaceAccess.tsx";
import { PeopleWithAccess } from "#/features/identity/organization-access/PeopleWithAccess.tsx";
import { routes } from "#/routes.ts";

export function PeopleWithAccessPageContent() {
  const { items } = useWorkspaceAccess();

  return <PeopleWithAccess mayFindPeople={!!items?.some(({ href }) => href === routes.people)} />;
}

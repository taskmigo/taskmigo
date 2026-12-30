"use client";

import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { OrganizationPeople } from "#/features/identity/organization-access/OrganizationPeople.tsx";
import { useUIAccess } from "#/internal/shared/ui-access/ui-access-context.ts";

export function OrganizationPeoplePageContent() {
  return <OrganizationPeople mayFindPeople={useUIAccess(pageResources.people.id) === "allowed"} />;
}

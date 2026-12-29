"use client";

import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { PeopleWithAccess } from "#/features/identity/organization-access/PeopleWithAccess.tsx";
import { useUIAccess } from "#/internal/shared/ui-access/UiAccessProvider.tsx";

export function PeopleWithAccessPageContent() {
  return <PeopleWithAccess mayFindPeople={useUIAccess(pageResources.people.id) === "allowed"} />;
}

"use client";

import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import { ProjectMembers } from "#/features/identity/project-members/ProjectMembers.tsx";
import { useUIAccess } from "#/internal/shared/ui-access/ui-access-context.ts";

export function ProjectMembersPageContent() {
  return <ProjectMembers mayFindPeople={useUIAccess(pageResources.people.id) === "allowed"} />;
}

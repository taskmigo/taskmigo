"use client";

import { pageResources } from "#/app/_layouts/workspace/navigation.ts";
import type { Viewer } from "#/features/organization/suggested-administrator.ts";
import { ProjectList } from "#/features/project/ProjectList.tsx";
import { useUIAccess } from "#/internal/shared/ui-access/ui-access-context.ts";

export function ProjectsPageContent({ viewer }: { viewer: Viewer }) {
  return <ProjectList viewer={viewer} mayListPeople={useUIAccess(pageResources.people.id) === "allowed"} />;
}

"use client";

import { useUIAccessState } from "#/internal/shared/ui-access/ui-access-context.ts";
import type { WorkspaceScope } from "#/internal/runtime/organization/work-organization.ts";
import { destinations, type Destination } from "./navigation";
import { useOrganizationSelection } from "./OrganizationProvider.tsx";

const every: readonly Destination[] = [...destinations.organization, ...destinations.project, ...destinations.instance];
const ofInstance = new Set<string>(destinations.instance.map(({ href }) => href));
const ofProject = new Set<string>(destinations.project.map(({ href }) => href));

function ofScope(scope: WorkspaceScope, href: string) {
  if (scope === "instance") {
    return ofInstance.has(href);
  }

  return scope === "project" ? ofProject.has(href) : !ofInstance.has(href) && !ofProject.has(href);
}

/** The pages that are shown to the User: those of the Instance and those of the selected Organization or Project. */
export function useDestinations(): { items: Destination[] | undefined; incomplete: boolean } {
  const { decide, failed } = useUIAccessState();
  const decisions = every.map((item) => decide(item.resource.id));

  return {
    items: decisions.includes("loading") ? undefined : every.filter((_, index) => decisions[index] === "allowed"),
    // Some decisions could not be read, so a page may be missing.
    incomplete: failed,
  };
}

/** The scope that the workspace shows, and the pages of that scope which are shown to the User. */
export function useWorkspaceScope() {
  const { items, incomplete } = useDestinations();
  const { scope: current, available } = useOrganizationSelection();
  const instanceItems = items?.filter(({ href }) => ofInstance.has(href));
  const wanted: WorkspaceScope = current ?? (available?.length === 0 ? "instance" : "organization");
  // Somebody without any page of the Instance is not in Instance administration, whatever the address says.

  const scope: WorkspaceScope =
    // Decisions that could not be read say nothing about that, so the address keeps its scope.
    wanted === "instance" && !incomplete && instanceItems?.length === 0 ? "organization" : wanted;

  return {
    scope,
    items: items?.filter(({ href }) => ofScope(scope, href)),
    hasInstance: !!instanceItems?.length,
    incomplete,
  };
}

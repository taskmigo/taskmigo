"use client";

import { useUIAccessState } from "#/internal/shared/ui-access/ui-access-context.ts";
import { destinations, type Destination } from "./navigation";

const every: readonly Destination[] = [...destinations.organization, ...destinations.instance];

/** The pages that are shown to the User: those of the Instance and those of the selected Organization. */
export function useDestinations(): { items: Destination[] | undefined; incomplete: boolean } {
  const { decide, failed } = useUIAccessState();
  const decisions = every.map((item) => decide(item.resource.id));

  return {
    items: decisions.includes("loading") ? undefined : every.filter((_, index) => decisions[index] === "allowed"),
    // Some decisions could not be read, so a page may be missing.
    incomplete: failed,
  };
}

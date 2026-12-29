"use client";

import { defaultOrganizationId } from "@taskmigo/protocol";
import type { ReactNode } from "react";
import { UIAccessProvider } from "#/internal/shared/ui-access/UiAccessProvider.tsx";
import { unknownOrganizationId, useOrganizationSelection } from "./OrganizationProvider.tsx";

/** Reads which protected parts may be shown in the Organization of the workspace. */
export function WorkspaceUIAccess({ children }: { children: ReactNode }) {
  const { id, settled } = useOrganizationSelection();
  // Until it is settled, nothing that was read for the default Organization stands in for another one.
  const organizationId = id ?? (settled ? defaultOrganizationId : unknownOrganizationId);

  return (
    <UIAccessProvider organizationId={organizationId} settled={settled}>
      {children}
    </UIAccessProvider>
  );
}

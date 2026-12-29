"use client";

import { defaultOrganizationId } from "@taskmigo/protocol";
import type { ReactNode } from "react";
import { UIAccessProvider } from "#/internal/shared/ui-access/UiAccessProvider.tsx";
import { useOrganizationSelection } from "./OrganizationProvider.tsx";

/** Reads which protected parts may be shown in the Organization of the workspace. */
export function WorkspaceUIAccess({ children }: { children: ReactNode }) {
  const { id = defaultOrganizationId, settled } = useOrganizationSelection();

  return (
    <UIAccessProvider organizationId={id} settled={settled}>
      {children}
    </UIAccessProvider>
  );
}

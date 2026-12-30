"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { ScopeName } from "./PageTitle.tsx";
import { useOrganizationSelection } from "./OrganizationProvider.tsx";
import { useWorkspaceScope } from "./use-destinations.ts";

/** Tells the breadcrumb the name of the scope that the workspace shows, while there is more than one to be in. */
export function ScopeNameProvider({ children }: { children: ReactNode }) {
  const t = useTranslations("organizations");
  const { scope, hasInstance } = useWorkspaceScope();
  const { available, selected } = useOrganizationSelection();

  const organization = hasInstance || (available?.length ?? 0) > 1 ? selected?.name : undefined;

  return <ScopeName value={scope === "instance" ? t("instance") : organization}>{children}</ScopeName>;
}

"use client";

import { useLocale } from "next-intl";
import { organizationTree } from "./organization-model.ts";
import { useOrganizations } from "./organization-queries.ts";

/** The hierarchy as it is now, for dialogs that stay open while it changes. */
export function useOrganizationTree() {
  return organizationTree(useOrganizations().data ?? [], useLocale());
}

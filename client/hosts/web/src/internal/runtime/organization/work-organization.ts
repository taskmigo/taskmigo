"use client";

import { createContext, use } from "react";

/** Pages below it show the work of one Organization. */
export const workNamespace = "/work/";

export interface WorkOrganization {
  /** The Organization whose work the pages show; missing for the default Organization. */
  readonly id?: string | undefined;
  /** An archived Organization shows its work and accepts no change. */
  readonly readOnly: boolean;
  /** Finds out whether it was archived meanwhile, after a change was refused. */
  readonly refresh?: () => void;
}

export const WorkOrganizationContext = createContext<WorkOrganization>({ readOnly: false });

export const organizationParameter = "organization";

/** The address of a work page in the given Organization. Every other page belongs to all of them. */
export function workPath(href: string, organizationId?: string) {
  return organizationId && href.startsWith(workNamespace)
    ? `${href}?${new URLSearchParams({ [organizationParameter]: organizationId })}`
    : href;
}

/** Names the selected Organization in the address of a work page, so that every link and redirect stays in it. */
export function useWorkPath() {
  const { id } = use(WorkOrganizationContext);

  return (href: string) => workPath(href, id);
}

export function useReadOnlyWork() {
  return use(WorkOrganizationContext).readOnly;
}

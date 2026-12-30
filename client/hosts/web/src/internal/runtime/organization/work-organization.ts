"use client";

import { createContext, use } from "react";

/** The key that the default Organization has in every installation. */
export const defaultOrganizationKey = "default";

/** Pages of the Instance, or about all Organizations. */
const instanceNamespace = "/instance/";

/**
 * Pages of one Organization. The routes of the application leave out which one; the address of a page names it by its
 * key, as in `/org/acme/tickets`.
 */
const organizationNamespace = "/org/";

/**
 * Pages of one Project of an Organization, as in `/org/acme/project/website/members`. Their routes are
 * `/org/~project/...`: a key has no `~`, so a route is never the address of an Organization, also not of one whose key
 * is `project`.
 */
const projectAddress = /^\/org\/[^/]+\/project\/[^/]+/;
const projectRoute = "/org/~project/";

export type WorkspaceScope = "instance" | "organization" | "project";

/** The scope that an address is about; pages such as Overview belong to none. */
export function scopeOf(pathname: string): WorkspaceScope | undefined {
  if (pathname.startsWith(instanceNamespace)) {
    return "instance";
  }
  if (projectAddress.test(pathname) || pathname.startsWith(projectRoute)) {
    return "project";
  }

  return pathname.startsWith(organizationNamespace) ? "organization" : undefined;
}

/** The Organization key in an address, or undefined for a page that belongs to no Organization. */
export function organizationKeyOf(pathname: string) {
  return pathname.startsWith(organizationNamespace) ? pathname.split("/")[2]?.toLowerCase() : undefined;
}

/** The Project key in an address, or undefined for a page that belongs to no Project. */
export function projectKeyOf(pathname: string) {
  return projectAddress.test(pathname) ? pathname.split("/")[4]?.toLowerCase() : undefined;
}

/** The route of an address, without the keys that name its Organization and Project. */
export function routeOf(pathname: string) {
  return pathname.replace(projectAddress, "/org/~project").replace(/^\/org\/(?!~project\/)[^/]+/, "/org");
}

export interface WorkOrganization {
  /** The Organization whose work the pages show; missing for the default Organization. */
  readonly id?: string | undefined;
  /** The key that addresses name it by. */
  readonly key?: string | undefined;
  /** The key of the Project of the address, on the pages of a Project. */
  readonly projectKey?: string | undefined;
  /** The address names an Organization whose identity is not known yet, so nothing of it can be read. */
  readonly pending?: boolean;
  /** The Organizations could not be read, so the one in the address cannot be told apart. */
  readonly failed?: boolean;
  /** An archived Organization shows its work and accepts no change. */
  readonly readOnly: boolean;
  /** The Project of the current page, or of the last one of this tab. Missing outside a Project. */
  readonly project?:
    | {
        readonly id: string | undefined;
        readonly pending: boolean;
        readonly failed: boolean;
        readonly readOnly: boolean;
      }
    | undefined;
  /** Finds out whether it was archived meanwhile, after a change was refused. */
  readonly refresh?: () => void;
}

export const WorkOrganizationContext = createContext<WorkOrganization>({ readOnly: false });

/**
 * The address of a route of an Organization or of a Project, in the given one. Every other route is its own address.
 */
export function workPath(href: string, key: string = defaultOrganizationKey, projectKey?: string) {
  if (href.startsWith(projectRoute) && projectKey !== undefined) {
    const page = href.slice(projectRoute.length);

    return `${organizationNamespace}${encodeURIComponent(key)}/project/${encodeURIComponent(projectKey)}/${page}`;
  }

  return href.startsWith(organizationNamespace)
    ? `${organizationNamespace}${encodeURIComponent(key)}/${href.slice(organizationNamespace.length)}`
    : href;
}

/** Names the selected Organization in the address of its pages, so that every link and redirect stays in it. */
export function useWorkPath() {
  const { key, projectKey } = use(WorkOrganizationContext);

  return (href: string) => workPath(href, key, projectKey);
}

export function useReadOnlyWork() {
  return use(WorkOrganizationContext).readOnly;
}

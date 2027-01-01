"use client";

import { useTranslations } from "next-intl";
import { createContext, Fragment, useContext } from "react";
import { createPortal } from "react-dom";
import { BreadcrumbItem, BreadcrumbLink, BreadcrumbPage, BreadcrumbSeparator } from "@taskmigo/ui/Breadcrumb";
import { Skeleton } from "@taskmigo/ui/Skeleton";
import { WorkLink } from "#/internal/runtime/organization/WorkLink.tsx";
import { routes } from "#/routes.ts";

/** The header breadcrumb list the workspace shell provides for the current page. */
export const BreadcrumbSlot = createContext<HTMLOListElement | undefined>(undefined);

/** The name of the current scope, when there is more than one to be in; the breadcrumb starts with it. */
export const ScopeName = createContext<string | undefined>(undefined);

/** Keys of the `pages` messages that name a page in the breadcrumb. */
export type PageName =
  | "overview"
  | "groups"
  | "group"
  | "addGroup"
  | "people"
  | "accessRules"
  | "statementPlayground"
  | "addPerson"
  | "person"
  | "roles"
  | "role"
  | "addRole"
  | "ticketType"
  | "ticketField"
  | "ticketTypes"
  | "ticketFields"
  | "tickets"
  | "createTicket"
  | "ticket"
  | "aclLog"
  | "aclLogEntry"
  | "auditHistory"
  | "configuration"
  | "email"
  | "organizations"
  | "organizationPeople"
  | "organizationDirectory"
  | "organizationGroups"
  | "organizationRoles"
  | "organizationProjects"
  | "projectMembers"
  | "projectMember"
  | "organizationRules"
  | "addRule"
  | "instanceSettings"
  | "organizationSettings"
  | "projectSettings";

export interface BreadcrumbParent {
  page: PageName;
  href: string;
}

/**
 * Names the page in the header breadcrumb, after the workspace and any parent pages the viewer can return to.
 * Render it once from the page.
 */
export function PageTitle({
  parents = [],
  page,
  title,
  loading = false,
}: {
  parents?: readonly BreadcrumbParent[];
  page: PageName;
  title?: string | undefined;
  loading?: boolean;
}) {
  const t = useTranslations("pages");
  const slot = useContext(BreadcrumbSlot);
  const scopeName = useContext(ScopeName);

  if (!slot) {
    return;
  }

  return createPortal(
    <>
      <BreadcrumbItem className="hidden sm:inline-flex">
        <BreadcrumbLink render={<WorkLink href={routes.overview} />}>{scopeName ?? t("workspace")}</BreadcrumbLink>
      </BreadcrumbItem>
      <BreadcrumbSeparator className="hidden sm:block" />
      {parents.map((parent) => (
        <Fragment key={parent.href}>
          <BreadcrumbItem>
            <BreadcrumbLink render={<WorkLink href={parent.href} />}>{t(parent.page)}</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
        </Fragment>
      ))}
      <BreadcrumbItem>
        {loading ? (
          <Skeleton aria-hidden="true" className="h-4 w-24" />
        ) : (
          <BreadcrumbPage className="font-medium">{title ?? t(page)}</BreadcrumbPage>
        )}
      </BreadcrumbItem>
    </>,
    slot,
  );
}

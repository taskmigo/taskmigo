"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { createContext, Fragment, useContext } from "react";
import { createPortal } from "react-dom";
import { BreadcrumbItem, BreadcrumbLink, BreadcrumbPage, BreadcrumbSeparator } from "@taskmigo/ui/Breadcrumb";
import { routes } from "#/routes.ts";

/** The header breadcrumb list the workspace shell provides for the current page. */
export const BreadcrumbSlot = createContext<HTMLOListElement | undefined>(undefined);

/** Keys of the `pages` messages that name a page in the breadcrumb. */
export type PageName =
  | "overview"
  | "groups"
  | "people"
  | "accessRules"
  | "addPerson"
  | "settings"
  | "roles"
  | "ticketType"
  | "ticketField"
  | "ticketTypes"
  | "ticketFields"
  | "tickets"
  | "createTicket"
  | "ticket"
  | "auditHistory"
  | "configuration";

export interface BreadcrumbParent {
  page: PageName;
  href: string;
}

/**
 * Names the page in the header breadcrumb, after the workspace and any parent pages the viewer can return to.
 * Render it once from the page.
 */
export function PageTitle({ parents = [], page }: { parents?: readonly BreadcrumbParent[]; page: PageName }) {
  const t = useTranslations("pages");
  const slot = useContext(BreadcrumbSlot);

  if (!slot) {
    return;
  }

  return createPortal(
    <>
      <BreadcrumbItem className="hidden sm:inline-flex">
        <BreadcrumbLink render={<Link href={routes.overview} />}>{t("workspace")}</BreadcrumbLink>
      </BreadcrumbItem>
      <BreadcrumbSeparator className="hidden sm:block" />
      {parents.map((parent) => (
        <Fragment key={parent.href}>
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link href={parent.href} />}>{t(parent.page)}</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
        </Fragment>
      ))}
      <BreadcrumbItem>
        <BreadcrumbPage className="font-medium">{t(page)}</BreadcrumbPage>
      </BreadcrumbItem>
    </>,
    slot,
  );
}

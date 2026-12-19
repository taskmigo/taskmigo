"use client";

import Link from "next/link";
import { createContext, Fragment, useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { BreadcrumbItem, BreadcrumbLink, BreadcrumbPage, BreadcrumbSeparator } from "@taskmigo/ui/Breadcrumb";
import { routes } from "#/routes.ts";

/** The header breadcrumb list the workspace shell provides for the current page. */
export const BreadcrumbSlot = createContext<HTMLOListElement | undefined>(undefined);

export interface BreadcrumbParent {
  title: string;
  href: string;
}

/**
 * Names the page in the header breadcrumb, after the workspace and any parent pages the viewer can return to.
 * Render it once from the page.
 */
export function PageTitle({ parents = [], children }: { parents?: readonly BreadcrumbParent[]; children: ReactNode }) {
  const slot = useContext(BreadcrumbSlot);

  if (!slot) {
    return;
  }

  return createPortal(
    <>
      <BreadcrumbItem className="hidden sm:inline-flex">
        <BreadcrumbLink render={<Link href={routes.overview} />}>Workspace</BreadcrumbLink>
      </BreadcrumbItem>
      <BreadcrumbSeparator className="hidden sm:block" />
      {parents.map((parent) => (
        <Fragment key={parent.href}>
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link href={parent.href} />}>{parent.title}</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
        </Fragment>
      ))}
      <BreadcrumbItem>
        <BreadcrumbPage className="font-medium">{children}</BreadcrumbPage>
      </BreadcrumbItem>
    </>,
    slot,
  );
}

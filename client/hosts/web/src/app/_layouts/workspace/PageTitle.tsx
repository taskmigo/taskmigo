"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { createContext, Fragment, useContext } from "react";
import { createPortal } from "react-dom";
import { BreadcrumbItem, BreadcrumbLink, BreadcrumbPage, BreadcrumbSeparator } from "@taskmigo/ui/Breadcrumb";
import { Skeleton } from "@taskmigo/ui/Skeleton";
import { routes } from "#/routes.ts";

/** The header breadcrumb list the workspace shell provides for the current page. */
export const BreadcrumbSlot = createContext<HTMLOListElement | undefined>(undefined);

export interface BreadcrumbParent {
  title: string;
  path: string;
}

/**
 * Names the page in the header breadcrumb, after the workspace and any parent pages the viewer can return to.
 * Render it once from the page.
 */
export function PageTitle({
  parents = [],
  loading = false,
  page,
  title,
}: {
  parents?: readonly BreadcrumbParent[];
  loading?: boolean;
} & ({ page: "overview" | "settings"; title?: never } | { page?: never; title: string })) {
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
        <Fragment key={parent.path}>
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link href={parent.path} />}>{parent.title}</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
        </Fragment>
      ))}
      <BreadcrumbItem>
        {loading ? (
          <Skeleton aria-hidden="true" className="h-4 w-24" />
        ) : (
          <BreadcrumbPage className="font-medium">{title ?? (page && t(page))}</BreadcrumbPage>
        )}
      </BreadcrumbItem>
    </>,
    slot,
  );
}

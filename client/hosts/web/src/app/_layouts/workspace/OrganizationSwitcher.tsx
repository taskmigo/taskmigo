"use client";

import { type Organization } from "@taskmigo/protocol";
import { Button, linkButtonVariants } from "@taskmigo/ui/Button";
import { SearchInput } from "@taskmigo/ui/Form";
import { Popover, PopoverContent, PopoverTrigger } from "@taskmigo/ui/Popover";
import { Building2, Check, ChevronsUpDown, Server } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useRef, useState, type Ref } from "react";
import {
  matchesOrganization,
  organizationTree,
  type OrganizationNode,
} from "#/features/organization/organization-model.ts";
import { LifecycleBadge } from "#/features/ticketing/LifecycleBadge.tsx";
import { scopeOf, workPath } from "#/internal/runtime/organization/work-organization.ts";
import { routes } from "#/routes.ts";
import { useOrganizationSelection } from "./OrganizationProvider.tsx";
import { useDestinations, useWorkspaceScope } from "./use-destinations.ts";

const compactHidden = "md:max-lg:hidden lg:group-data-[compact=true]/shell:hidden";

const ticketsOf = ({ key }: Organization) => workPath(routes.tickets, key.toLowerCase());

/**
 * Shows the scope that the workspace is in, the Instance or an Organization, and opens another one. It is hidden as long
 * as there is no other one to open, so a workspace with a single Organization stays simple.
 */
export function OrganizationSwitcher({ close }: { close?: (() => void) | undefined }) {
  const t = useTranslations("organizations");
  const [open, setOpen] = useState(false);
  // The Instance stands above the search, which still receives the focus.
  const searchBox = useRef<HTMLInputElement>(null);
  const { available, listFailed, selected } = useOrganizationSelection();
  const { items } = useDestinations();
  const { scope, hasInstance } = useWorkspaceScope();
  const instance = scope === "instance";

  // In an archived Organization, or one that the User cannot open, it is the way back.
  const another = available?.some(({ id, status }) => id !== selected?.id && status === "ACTIVE");
  // A list that cannot be read must not take the way to the Instance with it.
  if (!(available || listFailed) || !(another || hasInstance)) {
    return;
  }

  const name = instance ? t("instance") : (selected?.name ?? t("unknown"));
  const instanceHome = items?.find(({ href }) => scopeOf(href) === "instance")?.href;

  const leave = () => {
    setOpen(false);
    close?.();
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={instance ? name : t("switcher.label", { name })}
        title={name}
        render={
          <Button
            variant="outline"
            className="mb-2 h-11 w-full justify-start gap-3 px-3 md:max-lg:justify-center md:max-lg:px-0 lg:group-data-[compact=true]/shell:justify-center lg:group-data-[compact=true]/shell:px-0"
          />
        }
      >
        {instance ? <Server className="size-5 shrink-0" /> : <Building2 className="size-5 shrink-0" />}
        <span className={`min-w-0 flex-1 truncate text-left ${compactHidden}`}>{name}</span>
        <ChevronsUpDown className={`text-muted-foreground ${compactHidden}`} />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        initialFocus={searchBox}
        className="w-80 max-w-(--available-width) gap-2 p-2"
        aria-label={t("switcher.title")}
      >
        {instanceHome && (
          <div className="border-b pb-2">
            <Link
              href={instanceHome}
              onClick={leave}
              aria-current={instance ? "true" : undefined}
              className={linkButtonVariants("ghost", "w-full justify-start gap-2 px-3")}
            >
              <Server className="size-4 shrink-0" />
              <span className="min-w-0 flex-1 text-left">{t("instance")}</span>
              {instance && <Check aria-hidden="true" />}
            </Link>
          </div>
        )}
        <Choices
          searchBox={searchBox}
          organizations={available ?? []}
          selected={instance ? undefined : selected}
          onLeave={leave}
        />
        {items?.some(({ href }) => href === routes.organizations) && (
          <Link href={routes.organizations} onClick={leave} className={linkButtonVariants("ghost", "justify-start")}>
            {t("switcher.manage")}
          </Link>
        )}
      </PopoverContent>
    </Popover>
  );
}

/** Is mounted only while the switcher is open, so every opening starts without a search. */
function Choices({
  searchBox,
  organizations,
  selected,
  onLeave,
}: {
  searchBox: Ref<HTMLInputElement>;
  organizations: readonly Organization[];
  selected: Organization | undefined;
  onLeave: () => void;
}) {
  const t = useTranslations("organizations");
  const [search, setSearch] = useState("");
  const tree = organizationTree(organizations, useLocale());

  const searching = !!search.trim();

  const shown = searching
    ? tree
        .filter(({ organization }) => matchesOrganization(organization, search))
        // Without the Organizations between them, levels would mislead.
        .map((node): OrganizationNode => ({ ...node, level: 1 }))
    : tree.filter(({ organization }) => organization.status === "ACTIVE" || organization.id === selected?.id);

  return (
    <>
      <SearchInput
        ref={searchBox}
        aria-label={t("switcher.search")}
        placeholder={t("switcher.search")}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {shown.length === 0 && (
        <p role="status" className="px-3 py-2 text-muted-foreground">
          {t("switcher.empty")}
        </p>
      )}
      <ul className="max-h-[min(20rem,50dvh)] overflow-y-auto overscroll-contain" aria-label={t("title")}>
        {shown.map(({ organization, level, parent }) => (
          <li key={organization.id}>
            <Link
              href={ticketsOf(organization)}
              onClick={onLeave}
              aria-current={organization.id === selected?.id ? "true" : undefined}
              className={linkButtonVariants("ghost", "h-auto min-h-9 w-full justify-start py-1.5 whitespace-normal")}
              style={{ paddingInlineStart: `${level * 0.75}rem` }}
            >
              <span className="min-w-0 flex-1 text-left wrap-anywhere">
                {organization.name}
                {parent && (
                  <span className={searching ? "block text-xs text-muted-foreground" : "sr-only"}>
                    {t("below", { name: parent })}
                  </span>
                )}
              </span>
              {organization.status === "ARCHIVED" && <LifecycleBadge status="ARCHIVED" label={t("status.ARCHIVED")} />}
              {organization.id === selected?.id && <Check aria-hidden="true" />}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

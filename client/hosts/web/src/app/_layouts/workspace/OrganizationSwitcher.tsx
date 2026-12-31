"use client";

import type { AvailableProject, Organization } from "@taskmigo/protocol";
import { Button, linkButtonVariants } from "@taskmigo/ui/Button";
import { SearchInput } from "@taskmigo/ui/Form";
import { Popover, PopoverContent, PopoverTrigger } from "@taskmigo/ui/Popover";
import { Building2, Check, ChevronsUpDown, FolderKanban, Server } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Fragment, use, useRef, useState, type Ref } from "react";
import {
  matchesOrganization,
  organizationTree,
  type OrganizationNode,
} from "#/features/organization/organization-model.ts";
import { LifecycleBadge } from "#/features/ticketing/LifecycleBadge.tsx";
import { scopeOf, WorkOrganizationContext, workPath } from "#/internal/runtime/organization/work-organization.ts";
import { routes } from "#/routes.ts";
import { useOrganizationSelection } from "./OrganizationProvider.tsx";
import { useDestinations, useWorkspaceScope } from "./use-destinations.ts";

const compactHidden = "md:max-lg:hidden lg:group-data-[compact=true]/shell:hidden";

const ticketsOf = ({ key }: Organization) => workPath(routes.tickets, key.toLowerCase());

const ticketsOfProject = ({ key, organization }: AvailableProject) =>
  workPath(routes.tickets, organization.key.toLowerCase(), key.toLowerCase());

/** A shared Project is listed below each of its Organizations, so both identities tell an entry apart. */
const isSameEntry = ({ id, organization }: AvailableProject, other: AvailableProject | undefined) =>
  id === other?.id && organization.id === other.organization.id;

/**
 * Shows the scope that the workspace is in, the Instance, an Organization or a Project, and opens another one. It is
 * hidden as long as there is no other one to open, so a workspace with a single Organization stays simple.
 */
export function OrganizationSwitcher({ close }: { close?: (() => void) | undefined }) {
  const t = useTranslations("organizations");
  const [open, setOpen] = useState(false);
  // The Instance stands above the search, which still receives the focus.
  const searchBox = useRef<HTMLInputElement>(null);
  const { available, listFailed, selected, projects, selectedProject } = useOrganizationSelection();
  const { items } = useDestinations();
  const { scope, hasInstance } = useWorkspaceScope();
  const { project } = use(WorkOrganizationContext);
  const instance = scope === "instance";
  const inProject = scope === "project";
  // In an archived Organization or Project, or one that the User cannot open, it is the way back.

  const another =
    available?.some(({ id, status }) =>
      inProject
        ? id === selectedProject?.organization.id || status === "ACTIVE"
        : id !== selected?.id && status === "ACTIVE",
    ) ||
    projects?.some((project) => !(inProject && isSameEntry(project, selectedProject)) && project.status === "ACTIVE");
  // A list that cannot be read must not take the way to the Instance with it.

  if (!(available || listFailed) || !(another || hasInstance)) {
    return;
  }

  const current = inProject ? selectedProject?.name : selected?.name;
  // Until the Projects are read, the one of the address is not yet unknown.
  const unnamed = inProject && project?.pending ? t("loadingProject") : t(inProject ? "unknownProject" : "unknown");
  const name = instance ? t("instance") : (current ?? unnamed);
  const withProjects = !!projects?.length;
  const label = t(inProject ? "switcher.projectLabel" : "switcher.label", { name });
  const PlaceIcon = inProject ? FolderKanban : Building2;
  const Icon = instance ? Server : PlaceIcon;
  const instanceHome = items?.find(({ href }) => scopeOf(href) === "instance")?.href;

  const leave = () => {
    setOpen(false);
    close?.();
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={instance ? name : label}
        title={name}
        render={
          <Button
            variant="outline"
            className="mb-2 h-11 w-full justify-start gap-3 px-3 md:max-lg:justify-center md:max-lg:px-0 lg:group-data-[compact=true]/shell:justify-center lg:group-data-[compact=true]/shell:px-0"
          />
        }
      >
        <Icon className="size-5 shrink-0" />
        <span className={`min-w-0 flex-1 truncate text-left ${compactHidden}`}>{name}</span>
        <ChevronsUpDown className={`text-muted-foreground ${compactHidden}`} />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        initialFocus={searchBox}
        className="w-80 max-w-(--available-width) gap-2 p-2"
        aria-label={t(withProjects ? "switcher.titleWithProjects" : "switcher.title")}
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
          projects={projects ?? []}
          selected={instance || inProject ? undefined : selected}
          selectedProject={inProject ? selectedProject : undefined}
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

const rowClass = "h-auto min-h-9 w-full justify-start py-1.5 whitespace-normal";

const indent = (level: number) => ({ paddingInlineStart: `${level * 0.75}rem` });

/** Is mounted only while the switcher is open, so every opening starts without a search. */
function Choices({
  searchBox,
  organizations,
  projects,
  selected,
  selectedProject,
  onLeave,
}: {
  searchBox: Ref<HTMLInputElement>;
  organizations: readonly Organization[];
  projects: readonly AvailableProject[];
  selected: Organization | undefined;
  selectedProject: AvailableProject | undefined;
  onLeave: () => void;
}) {
  const t = useTranslations("organizations");
  const [search, setSearch] = useState("");
  const locale = useLocale();
  const tree = organizationTree(organizations, locale);

  // A shared Project can be open at an address that it is not listed below. Then one of its entries stands for it.
  const current = projects.some((project) => isSameEntry(project, selectedProject))
    ? selectedProject
    : projects.find((project) => project.id === selectedProject?.id);

  const isCurrent = (project: AvailableProject) => isSameEntry(project, current);

  const searching = !!search.trim();

  const listed = projects
    .filter((project) =>
      searching
        ? matchesOrganization(project, search) || matchesOrganization(project.organization, search)
        : project.status === "ACTIVE" || isCurrent(project),
    )
    .toSorted((left, right) => left.name.localeCompare(right.name, locale));

  const projectsOf = (id: string) => listed.filter((project) => project.organization.id === id);

  const shown = searching
    ? tree
        .filter(
          ({ organization }) => matchesOrganization(organization, search) || projectsOf(organization.id).length > 0,
        )
        // Without the Organizations between them, levels would mislead.
        .map((node): OrganizationNode => ({ ...node, level: 1 }))
    : tree.filter(
        ({ organization }) =>
          organization.status === "ACTIVE" ||
          organization.id === selected?.id ||
          projectsOf(organization.id).length > 0,
      );

  // The Organizations of Projects that the User cannot open are named, so that their Projects can be told apart.
  const openable = new Set(organizations.map(({ id }) => id));

  const outside = [
    ...new Map(
      listed
        .filter(({ organization }) => !openable.has(organization.id))
        .map(({ organization }) => [organization.id, organization]),
    ).values(),
  ].toSorted((left, right) => left.name.localeCompare(right.name, locale));

  const projectRows = (organization: { id: string; name: string }, level: number) =>
    projectsOf(organization.id).map((project) => (
      <li key={project.id}>
        <Link
          href={ticketsOfProject(project)}
          onClick={onLeave}
          aria-current={isCurrent(project) ? "true" : undefined}
          className={linkButtonVariants("ghost", rowClass)}
          style={indent(level + 1)}
        >
          <FolderKanban aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 text-left wrap-anywhere">
            {project.name}
            <span className="sr-only">{t("below", { name: organization.name })}</span>
          </span>
          {project.status === "ARCHIVED" && <LifecycleBadge status="ARCHIVED" label={t("status.ARCHIVED")} />}
          {isCurrent(project) && <Check aria-hidden="true" />}
        </Link>
      </li>
    ));

  return (
    <>
      <SearchInput
        ref={searchBox}
        aria-label={t("switcher.search")}
        placeholder={t("switcher.search")}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {shown.length === 0 && outside.length === 0 && (
        <p role="status" className="px-3 py-2 text-muted-foreground">
          {t(projects.length > 0 ? "switcher.emptyWithProjects" : "switcher.empty")}
        </p>
      )}
      <ul
        className="max-h-[min(20rem,50dvh)] overflow-y-auto overscroll-contain"
        aria-label={t(projects.length > 0 ? "switcher.listWithProjects" : "title")}
      >
        {shown.map(({ organization, level, parent }) => (
          <Fragment key={organization.id}>
            <li>
              <Link
                href={ticketsOf(organization)}
                onClick={onLeave}
                aria-current={organization.id === selected?.id ? "true" : undefined}
                className={linkButtonVariants("ghost", rowClass)}
                style={indent(level)}
              >
                <span className="min-w-0 flex-1 text-left wrap-anywhere">
                  {organization.name}
                  {parent && (
                    <span className={searching ? "block text-xs text-muted-foreground" : "sr-only"}>
                      {t("below", { name: parent })}
                    </span>
                  )}
                </span>
                {organization.status === "ARCHIVED" && (
                  <LifecycleBadge status="ARCHIVED" label={t("status.ARCHIVED")} />
                )}
                {organization.id === selected?.id && <Check aria-hidden="true" />}
              </Link>
            </li>
            {projectRows(organization, level)}
          </Fragment>
        ))}
        {outside.map((organization) => (
          <Fragment key={organization.id}>
            <li className="min-h-9 py-2 pe-3 wrap-anywhere text-muted-foreground" style={indent(1)}>
              {organization.name}
            </li>
            {projectRows(organization, 1)}
          </Fragment>
        ))}
      </ul>
    </>
  );
}

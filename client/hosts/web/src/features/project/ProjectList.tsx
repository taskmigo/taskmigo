"use client";

import { useQuery } from "@tanstack/react-query";
import type { Project } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { useDialogs } from "@taskmigo/ui/Dialogs";
import { TableCell, TableRow } from "@taskmigo/ui/Table";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { use, useEffect, useRef, useState } from "react";
import { useAccessPlace } from "#/features/identity/access-resource/access-place.ts";
import { suggestedAdministrator, type Viewer } from "#/features/organization/suggested-administrator.ts";
import { NamedScopeTable } from "#/features/shared/list/NamedScopeTable.tsx";
import { changeActions } from "#/features/shared/ui-access/actions.ts";
import { LifecycleBadge } from "#/features/ticketing/LifecycleBadge.tsx";
import { SharedQueryClientContext } from "#/internal/runtime/organization/shared-query-client.ts";
import { WorkOrganizationContext, workPath } from "#/internal/runtime/organization/work-organization.ts";
import { useShown } from "#/internal/shared/ui-access/ui-access-context.ts";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { isRefused } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { routes } from "#/routes.ts";
import { CreateProject } from "./CreateProject.tsx";
import { availableProjectsQuery, useProjects } from "./project-queries.ts";
import { ProjectActions } from "./ProjectActions.tsx";
import { ProjectInvitations } from "./ProjectInvitations.tsx";

/** Every Project of the selected Organization. */
export function ProjectList({ viewer, mayListPeople }: { viewer: Viewer; mayListPeople: boolean }) {
  const t = useTranslations("projects");
  const errorText = useErrorText();
  const format = useFormatter();
  const { open } = useDialogs();
  const { organizationId = "", readOnly = false } = useAccessPlace();
  const { key } = use(WorkOrganizationContext);
  const query = useProjects(organizationId);
  const sdk = useSDK();
  // Managing a Project gives no access in it, so only those with access can be opened.
  const openable = useQuery(availableProjectsQuery(sdk), use(SharedQueryClientContext));
  const { data: available } = openable;
  const canCreate = useShown(changeActions.createProject);
  // The Project that the Organization left is gone with everything that could be pressed for it.
  const [left, setLeft] = useState<string>();
  const leftNotice = useRef<HTMLParagraphElement>(null);

  useEffect(() => leftNotice.current?.focus(), [left]);

  const addressOf = (id: string) => {
    // The entry below this Organization, so that a shared Project opens here.
    const open = available?.find((project) => project.id === id && project.organization.id === organizationId);

    return open && workPath(routes.projectMembers, key, open.key.toLowerCase());
  };

  const namesBeside = (project: Project) =>
    format.list(
      project.organizations.filter(({ id }) => id !== project.organizationId).map(({ name }) => name),
      { type: "conjunction" },
    );

  return (
    <section className="space-y-6">
      <ListHeading
        title={t("title")}
        description={t("description")}
        action={
          canCreate &&
          !readOnly && (
            <Button
              onClick={() =>
                void open(CreateProject, { organizationId, creator: suggestedAdministrator(viewer), mayListPeople })
              }
            >
              <Plus />
              {t("create.title")}
            </Button>
          )
        }
      />
      {query.isPending && <p role="status">{t("loading")}</p>}
      {query.isError && (
        <Alert variant="destructive">
          <AlertTitle>{errorText(query.error, isRefused(query.error) ? undefined : t("failed"))}</AlertTitle>
          <AlertDescription>
            <Button variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}>
              {t("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {openable.isError && !available && (
        <Alert variant="destructive">
          <AlertTitle>{t("unavailable")}</AlertTitle>
          <AlertDescription>
            <Button variant="outline" disabled={openable.isFetching} onClick={() => void openable.refetch()}>
              {t("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {left !== undefined && (
        <p ref={leftNotice} role="status" tabIndex={-1} className="text-sm wrap-anywhere text-muted-foreground">
          {t("organizations.left", { name: left })}
        </p>
      )}
      <ProjectInvitations organizationId={organizationId} readOnly={readOnly} />
      {query.data?.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">{t("empty")}</p>}
      {query.data && query.data.length > 0 && (
        <NamedScopeTable
          columns={{
            name: t("columns.name"),
            key: t("columns.key"),
            status: t("columns.status"),
            actions: t("columns.actions"),
          }}
        >
          {query.data.map((project) => {
            const address = addressOf(project.id);

            return (
              <TableRow key={project.id}>
                <TableCell className="w-full max-w-0 whitespace-normal">
                  <div className="min-w-0">
                    {address ? (
                      <Link href={address} className="block rounded-sm font-medium wrap-anywhere hover:underline">
                        {project.name}
                      </Link>
                    ) : (
                      <span className="block font-medium wrap-anywhere">{project.name}</span>
                    )}
                    <span className="block text-xs wrap-anywhere text-muted-foreground">
                      {t(`role.${project.role}`)}
                      {project.organizations.length > 1 && ` · ${t("sharedWith", { names: namesBeside(project) })}`}
                    </span>
                    {!address && available && (
                      <span className="block text-xs text-muted-foreground">{t("noAccess")}</span>
                    )}
                    <span className="block font-mono text-xs wrap-anywhere text-muted-foreground md:hidden">
                      {project.key}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="font-mono text-sm max-md:hidden">{project.key}</TableCell>
                <TableCell>
                  <LifecycleBadge status={project.status} label={t(`status.${project.status}`)} />
                </TableCell>
                <TableCell className="text-right">
                  <ProjectActions project={project} address={address} readOnly={readOnly} onLeft={setLeft} />
                </TableCell>
              </TableRow>
            );
          })}
        </NamedScopeTable>
      )}
    </section>
  );
}

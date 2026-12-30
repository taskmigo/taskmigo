"use client";

import { NamedScopeTable } from "#/features/shared/list/NamedScopeTable.tsx";
import { changeActions } from "#/features/shared/ui-access/actions.ts";
import { useShown } from "#/internal/shared/ui-access/ui-access-context.ts";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { useDialogs } from "@taskmigo/ui/Dialogs";
import { TableCell, TableRow } from "@taskmigo/ui/Table";
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { LifecycleBadge } from "#/features/ticketing/LifecycleBadge.tsx";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { isRefused } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { CreateOrganization } from "./CreateOrganization.tsx";
import { useOrganizations } from "./organization-queries.ts";
import { OrganizationActions } from "./OrganizationActions.tsx";
import { suggestedAdministrator, type Viewer } from "./suggested-administrator.ts";
import { useOrganizationTree } from "./use-organization-tree.ts";

/** Every Organization of the Instance, each below its parent. */
export function OrganizationList({ viewer }: { viewer: Viewer }) {
  const t = useTranslations("organizations");
  const errorText = useErrorText();
  const { open } = useDialogs();
  const query = useOrganizations();
  const tree = useOrganizationTree();
  const canCreate = useShown(changeActions.createOrganization);

  return (
    <section className="space-y-6">
      <ListHeading
        title={t("title")}
        description={t("description")}
        action={
          canCreate && (
            <Button onClick={() => void open(CreateOrganization, { creator: suggestedAdministrator(viewer) })}>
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
      {query.data && (
        <NamedScopeTable
          columns={{
            name: t("columns.name"),
            key: t("columns.key"),
            status: t("columns.status"),
            actions: t("columns.actions"),
          }}
        >
          {tree.map(({ organization, level, parent }) => (
            <TableRow key={organization.id}>
              <TableCell className="w-full max-w-0 whitespace-normal">
                <div className="min-w-0" style={{ paddingInlineStart: `${level - 1}rem` }}>
                  <span className="block font-medium wrap-anywhere">{organization.name}</span>
                  {parent && <span className="sr-only">{t("below", { name: parent })}</span>}
                  <span className="block font-mono text-xs wrap-anywhere text-muted-foreground md:hidden">
                    {organization.key}
                  </span>
                </div>
              </TableCell>
              <TableCell className="font-mono text-sm max-md:hidden">{organization.key}</TableCell>
              <TableCell>
                <LifecycleBadge status={organization.status} label={t(`status.${organization.status}`)} />
              </TableCell>
              <TableCell className="text-right">
                <OrganizationActions organization={organization} />
              </TableCell>
            </TableRow>
          ))}
        </NamedScopeTable>
      )}
    </section>
  );
}

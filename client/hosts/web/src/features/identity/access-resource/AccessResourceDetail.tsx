"use client";

import { useShown } from "#/internal/shared/ui-access/ui-access-context.ts";
import { formLinkVariants } from "@taskmigo/ui/Form";
import { Pencil } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { AccessList } from "../AccessList.tsx";
import { DetailField } from "../DetailField.tsx";
import { PersonSection } from "../PersonSection.tsx";
import { useAccessPlace, useAccessResourceParts, useAccessResourcePaths } from "./access-place.ts";
import { DeleteFromPage } from "#/features/shared/list/DeleteFromPage.tsx";
import { useAccessResource, useDeleteAccessResources } from "./access-resource-queries.ts";
import { accessAssignments, accessKinds, type AccessResource, type AccessResourceKind } from "./access-resource.ts";
import { AccessResourceBoundary, AccessResourceIcon, ManagedBadge, type RenderTitle } from "./AccessResourceParts.tsx";
import { useAssignmentLabels } from "./use-assignment-labels.ts";

function Details({
  kind,
  id,
  data,
  onRefused,
}: {
  kind: AccessResourceKind;
  id: string;
  data: AccessResource;
  onRefused: () => void;
}) {
  const t = useTranslations("accessResources");
  const labels = useAssignmentLabels(kind);
  const paths = useAccessResourcePaths(kind);
  const { readOnly } = useAccessPlace();
  const parts = useAccessResourceParts(kind);
  const canEdit = useShown(parts.edit);
  const canDelete = useShown(parts.delete);
  const deletion = useDeleteAccessResources(kind, id);
  const showDetails = useShown(parts.details);
  const showAccess = useShown(parts.access);

  return (
    <article aria-label={t(`${kind}.detail`)} className="min-w-0 space-y-6">
      <header className="flex flex-wrap items-center gap-4 sm:gap-5">
        <AccessResourceIcon kind={kind} large />
        <div className="min-w-0 flex-1 basis-48">
          <h1 className="text-3xl font-bold tracking-tight break-words">{data.displayName}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="font-mono text-sm break-all text-muted-foreground">{data.code}</p>
            {data.managed && <ManagedBadge />}
          </div>
        </div>
        {canEdit && !data.managed && !readOnly && (
          <Link href={paths.edit(id)} className={formLinkVariants("outline") + " w-full sm:w-auto"}>
            <Pencil />
            {t("edit")}
          </Link>
        )}
        <DeleteFromPage
          offered={canDelete && !data.managed && !readOnly}
          copy={`accessResources.${kind}.delete`}
          item={{ id, displayName: data.displayName }}
          listPath={paths.list}
          remove={deletion.mutateAsync}
          onRefused={onRefused}
        />
      </header>
      {showDetails && (
        <PersonSection id="resource-details" title={t("details")}>
          <dl className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
            <DetailField label={t("name")}>{data.displayName}</DetailField>
            <DetailField label={t("code")}>{data.code}</DetailField>
            <DetailField label={t("description")} wide>
              <span className="whitespace-pre-line">{data.description || "—"}</span>
            </DetailField>
          </dl>
          {data.managed && <p className="mt-6 text-sm text-muted-foreground">{t("managedNote")}</p>}
        </PersonSection>
      )}
      {showAccess && (
        <PersonSection id="resource-access" title={t("access")}>
          <p className="mb-4 text-sm text-muted-foreground">{t(`${kind}.accessNote`)}</p>
          <AccessList
            searchLabel={t(`${kind}.search`)}
            sides={accessAssignments[kind].map((assignment) => ({
              kind: accessKinds[assignment],
              label: labels(assignment).name,
              assigned: data.assigned[assignment],
              inherited: data.inherited[assignment],
            }))}
          />
        </PersonSection>
      )}
    </article>
  );
}

/** One Group or Role: its profile, what it is assigned directly and what it only inherits. */
export function AccessResourceDetail({
  kind,
  id,
  renderTitle,
}: {
  kind: AccessResourceKind;
  id: string;
  renderTitle?: RenderTitle;
}) {
  const resource = useAccessResource(kind, id);

  return (
    <AccessResourceBoundary kind={kind} resource={resource} renderTitle={renderTitle}>
      {(data) => <Details kind={kind} id={id} data={data} onRefused={() => void resource.refetch()} />}
    </AccessResourceBoundary>
  );
}

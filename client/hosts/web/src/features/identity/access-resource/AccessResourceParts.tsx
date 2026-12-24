"use client";

import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Badge } from "@taskmigo/ui/Badge";
import { Button } from "@taskmigo/ui/Button";
import { Skeleton } from "@taskmigo/ui/Skeleton";
import { ShieldCheck, UsersRound } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import type { AccessResource, AccessResourceKind } from "./access-resource.ts";
import type { useAccessResource } from "./access-resource-queries.ts";

export const accessResourceIcons = { groups: UsersRound, roles: ShieldCheck };

/** Stands where a person's initials stand on the People screens. */
export function AccessResourceIcon({ kind, large = false }: { kind: AccessResourceKind; large?: boolean }) {
  const Icon = accessResourceIcons[kind];

  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary ${large ? "size-16" : "size-8"}`}
    >
      <Icon className={large ? "size-7" : "size-4"} />
    </span>
  );
}

export function ManagedBadge() {
  const t = useTranslations("accessResources");

  return (
    <Badge variant="outline" className="rounded-md" title={t("managedNote")}>
      {t("managed")}
    </Badge>
  );
}

export type RenderTitle = (state: { title?: string | undefined; loading: boolean }) => ReactNode;

/** Shows the resource once it is read. A refusal and a missing one read the same, so neither confirms it exists. */
export function AccessResourceBoundary({
  kind,
  resource,
  renderTitle,
  children,
}: {
  kind: AccessResourceKind;
  resource: ReturnType<typeof useAccessResource>;
  renderTitle?: RenderTitle | undefined;
  children: (data: AccessResource) => ReactNode;
}) {
  const t = useTranslations("accessResources");
  const errorText = useErrorText();

  if (resource.isPending) {
    return (
      <>
        {renderTitle?.({ loading: true })}
        <div role="status" aria-label={t("loading")} className="space-y-4">
          <Skeleton aria-hidden="true" className="h-10 w-64" />
          <Skeleton aria-hidden="true" className="h-24 w-full" />
        </div>
      </>
    );
  }
  if (resource.isError) {
    const { error } = resource;
    const unavailable = error instanceof SdkRequestError && (error.status === 403 || error.status === 404);

    return (
      <>
        {renderTitle?.({ loading: false })}
        <Alert variant={unavailable ? "default" : "destructive"}>
          <AlertTitle>
            {unavailable ? t(`${kind}.unavailableTitle`) : errorText(error, t(`${kind}.loadFailed`))}
          </AlertTitle>
          <AlertDescription>
            {unavailable ? (
              errorText(error, t(`${kind}.unavailableDescription`))
            ) : (
              <Button variant="outline" onClick={() => void resource.refetch()}>
                {t("retry")}
              </Button>
            )}
          </AlertDescription>
        </Alert>
      </>
    );
  }

  return (
    <>
      {renderTitle?.({ title: resource.data.displayName, loading: false })}
      {children(resource.data)}
    </>
  );
}

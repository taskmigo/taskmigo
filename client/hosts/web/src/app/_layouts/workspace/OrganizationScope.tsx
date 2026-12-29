"use client";

import { defaultOrganizationId } from "@taskmigo/protocol";
import { withOrganization } from "@taskmigo/sdk";
import { SDKProvider, useSDK } from "@taskmigo/sdk-react";
import { useQueryClient } from "@tanstack/react-query";
import { Alert, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { Skeleton } from "@taskmigo/ui/Skeleton";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { useTranslations } from "next-intl";
import { use, useMemo, type ReactNode } from "react";
import { AccessPlaceContext } from "#/features/identity/access-resource/access-place.ts";
import { QueryProvider } from "#/internal/runtime/query/QueryProvider.tsx";
import { SharedQueryClientContext } from "#/internal/runtime/organization/shared-query-client.ts";
import { WorkOrganizationContext } from "#/internal/runtime/organization/work-organization.ts";
import { UIAccessRefresher } from "#/internal/shared/ui-access/UiAccessProvider.tsx";

/** Shows work pages with the data of the selected Organization only. */
export function OrganizationScope({ children }: { children: ReactNode }) {
  const t = useTranslations("organizations");
  const { id, pending, failed, readOnly, refresh } = use(WorkOrganizationContext);

  // Without the identity of the Organization in the address, a page would read another one.
  if (failed) {
    return (
      <Alert variant="destructive">
        <AlertTitle>{t("unavailable")}</AlertTitle>
        <Button variant="outline" onClick={refresh}>
          {t("retry")}
        </Button>
      </Alert>
    );
  }
  if (pending) {
    return <Skeleton aria-hidden="true" className="h-48 w-full" />;
  }

  const content = (
    <>
      {readOnly && (
        <Alert className="mb-6">
          <AlertTitle>{t("readOnly")}</AlertTitle>
        </Alert>
      )}
      {children}
    </>
  );

  return id ? (
    <Scope key={id} id={id} refresh={refresh}>
      {content}
    </Scope>
  ) : (
    content
  );
}

/**
 * Shows the Groups, Roles, access rules and people of the selected Organization. Unlike work, these are those of the
 * Instance without a selection, so the default Organization is selected too.
 */
export function OrganizationAccessScope({ children }: { children: ReactNode }) {
  const { id, pending, failed, readOnly, refresh } = use(WorkOrganizationContext);
  const organizationId = id ?? defaultOrganizationId;
  const place = useMemo(() => ({ organizationId, readOnly }), [organizationId, readOnly]);
  const content = <AccessPlaceContext value={place}>{children}</AccessPlaceContext>;

  // The surrounding work scope shows the loading and failure states of an Organization that is not known yet.
  return id || pending || failed ? (
    content
  ) : (
    <Scope id={organizationId} refresh={refresh}>
      {content}
    </Scope>
  );
}

/**
 * Has its own cache, so nothing of another Organization can appear in it, and its own dialogs, because a dialog reads
 * the SDK and the cache from where it is shown.
 */
function Scope({ id, refresh, children }: { id: string; refresh: (() => void) | undefined; children: ReactNode }) {
  const shared = useQueryClient();
  const sdk = useSDK();
  const scoped = useMemo(() => withOrganization(sdk, id, () => refresh?.()), [sdk, id, refresh]);

  return (
    <SharedQueryClientContext value={shared}>
      <QueryProvider>
        <SDKProvider sdk={scoped}>
          <UIAccessRefresher />
          <DialogScope>{children}</DialogScope>
        </SDKProvider>
      </QueryProvider>
    </SharedQueryClientContext>
  );
}

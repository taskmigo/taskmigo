"use client";

import { changeActions } from "#/features/shared/ui-access/actions.ts";
import { useShown } from "#/internal/shared/ui-access/ui-access-context.ts";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useSDK } from "@taskmigo/sdk-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { Plus } from "lucide-react";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { LifecycleBadge } from "../LifecycleBadge";
import { panel } from "../panel";
import { TicketTemplateActivation } from "./TicketTemplateActivation";
import { TicketTemplateSnapshot } from "./TicketTemplateSnapshot";
import { InstantDate } from "#/features/account/time-zone/Instant.tsx";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useReadOnlyWork } from "#/internal/runtime/organization/work-organization.ts";

type Selection = { id: string; mode: "view" | "edit" };

function VersionPanel({
  ticketTypeId,
  selection,
  onClose,
  onActivated,
}: {
  ticketTypeId: string;
  selection: Selection;
  onClose: () => void;
  onActivated: (id: string) => void;
}) {
  const t = useTranslations("ticketTypes.history");
  const errorText = useErrorText();
  const sdk = useSDK();

  const query = useQuery({
    queryKey: ["ticketTypes", ticketTypeId, "templates", selection.id],
    gcTime: 0,
    queryFn: async ({ signal }) => {
      const response = unwrapSdkResult(
        await sdk.ticketTypes.getTemplate({ id: ticketTypeId, templateVersionId: selection.id }, { signal }),
      );

      if (response.data.id !== selection.id) {
        throw new Error("Unexpected Ticket Template identity.");
      }

      return response;
    },
  });

  if (query.data && selection.mode === "edit") {
    return (
      <TicketTemplateActivation
        ticketTypeId={ticketTypeId}
        initial={query.data.data}
        onCancel={onClose}
        onActivated={onActivated}
      />
    );
  }

  return (
    <section className={`space-y-4 ${panel}`} aria-label={t("details")}>
      {selection.mode === "edit" && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">{t("createVersion")}</h3>
          <Button variant="outline" onClick={onClose}>
            {t("cancel")}
          </Button>
        </div>
      )}
      {query.isPending && <p role="status">{t("loadingTemplate")}</p>}
      {query.isError && (
        <Alert variant="destructive">
          <AlertTitle>{errorText(query.error, t("loadTemplateFailed"))}</AlertTitle>
          <AlertDescription>
            <Button variant="outline" onClick={() => void query.refetch()}>
              {t("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {query.isSuccess && selection.mode === "view" && <TicketTemplateSnapshot template={query.data.data} />}
    </section>
  );
}

/** Inspect immutable versions side by side with their history; edit a full snapshot separately. */
export function TicketTemplateHistory({ ticketTypeId }: { ticketTypeId: string }) {
  const readOnly = useReadOnlyWork();
  const canCreate = useShown(changeActions.createTemplateVersion);
  const t = useTranslations("ticketTypes.history");
  const errorText = useErrorText();
  const sdk = useSDK();
  const client = useQueryClient();
  const [selection, setSelection] = useState<Selection>();
  const [confirmed, setConfirmed] = useState(false);

  const query = useQuery({
    queryKey: ["ticketTypes", ticketTypeId, "templates"],
    gcTime: 0,
    queryFn: async ({ signal }) =>
      unwrapSdkResult(await sdk.ticketTypes.listTemplates({ id: ticketTypeId }, { signal })),
  });

  const versions = query.data?.data ?? [];
  const active = versions.find((version) => version.status === "ACTIVE");
  // A draft closes when making one is no longer shown.
  const chosen = selection?.mode === "edit" && !canCreate ? undefined : selection;
  const current = chosen ?? (active ? { id: active.id, mode: "view" as const } : undefined);
  const editing = current?.mode === "edit";

  function activated(id: string) {
    setSelection({ id, mode: "view" });
    setConfirmed(true);
    void client.invalidateQueries({ queryKey: ["ticketTypes", ticketTypeId], exact: true });
    void client.invalidateQueries({ queryKey: ["ticketTypes"], exact: true });
    void client.invalidateQueries({ queryKey: ["ticketTypes", ticketTypeId, "templates"] });
  }

  return (
    <section className="min-w-0 space-y-4">
      {!editing && (
        <ListHeading
          headingLevel="h2"
          title={t("title")}
          description={t("description")}
          action={
            canCreate &&
            !readOnly && (
              <Button
                disabled={!active || !query.isSuccess || query.isFetching}
                onClick={() => {
                  if (active) {
                    setConfirmed(false);
                    setSelection({ id: active.id, mode: "edit" });
                  }
                }}
              >
                <Plus />
                {t("createVersion")}
              </Button>
            )
          }
        />
      )}
      {confirmed && (
        <p role="status" className="text-sm">
          {t("activated")}
        </p>
      )}
      {query.isPending && <p role="status">{t("loadingVersions")}</p>}
      {query.isError && (
        <Alert variant="destructive">
          <AlertTitle>{errorText(query.error, t("loadHistoryFailed"))}</AlertTitle>
          <AlertDescription>
            <Button variant="outline" onClick={() => void query.refetch()}>
              {t("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {query.isSuccess && versions.length === 0 && <p className="text-sm text-muted-foreground">{t("noVersions")}</p>}
      <div
        className={
          editing ? "min-w-0" : "grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(240px,320px)]"
        }
      >
        {!editing && versions.length > 0 && (
          <aside className={`space-y-3 lg:col-start-2 lg:row-start-1 ${panel}`} aria-label={t("versionHistory")}>
            <h3 className="font-semibold">{t("versionHistory")}</h3>
            {/* The padding keeps focus rings inside the scroll area. */}
            <ul className="-m-1 max-h-80 space-y-1 overflow-y-auto p-1">
              {versions.toReversed().map((version) => (
                <li key={version.id}>
                  <button
                    type="button"
                    aria-label={t("viewVersion", { version: version.version })}
                    aria-pressed={current?.id === version.id}
                    className="flex min-h-14 w-full items-center gap-3 rounded-md px-3 py-2 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-accent"
                    onClick={() => {
                      setConfirmed(false);
                      setSelection({ id: version.id, mode: "view" });
                    }}
                  >
                    <span className="min-w-0 flex-1 space-y-0.5">
                      <span className="block text-sm font-medium">{t("version", { version: version.version })}</span>
                      <span className="block text-xs text-muted-foreground">
                        <InstantDate at={version.activatedAt} />
                      </span>
                    </span>
                    <LifecycleBadge
                      status={version.status}
                      label={version.status === "ACTIVE" ? t("active") : t("superseded")}
                    />
                  </button>
                </li>
              ))}
            </ul>
          </aside>
        )}
        {current && (
          <div className="min-w-0 lg:col-start-1 lg:row-start-1">
            <VersionPanel
              key={current.id + current.mode}
              ticketTypeId={ticketTypeId}
              selection={current}
              onClose={() => setSelection(undefined)}
              onActivated={activated}
            />
          </div>
        )}
      </div>
    </section>
  );
}

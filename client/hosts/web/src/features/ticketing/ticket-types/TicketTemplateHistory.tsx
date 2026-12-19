"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { useSDK } from "@taskmigo/sdk-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Badge } from "@taskmigo/ui/Badge";
import { Button } from "@taskmigo/ui/Button";
import { ChevronRight, Plus } from "lucide-react";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { TicketTemplateActivation } from "./TicketTemplateActivation";
import { TicketTemplateSnapshot } from "./TicketTemplateSnapshot";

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
    <section className="min-w-0 space-y-4 rounded-lg border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">{selection.mode === "edit" ? t("createVersion") : t("details")}</h3>
        {selection.mode === "edit" && (
          <Button variant="outline" onClick={onClose}>
            {t("cancel")}
          </Button>
        )}
      </div>
      {query.isPending && <p role="status">{t("loadingTemplate")}</p>}
      {query.isError && (
        <Alert variant="destructive">
          <AlertTitle>{t("loadTemplateFailed")}</AlertTitle>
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
  const t = useTranslations("ticketTypes.history");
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
  const current = selection ?? (active ? { id: active.id, mode: "view" as const } : undefined);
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
      <ListHeading
        headingLevel="h2"
        title={t("title")}
        description={active ? t("activeDescription", { version: active.version }) : t("description")}
        action={
          !editing && (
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
      {confirmed && (
        <p role="status" className="text-sm">
          {t("activated")}
        </p>
      )}
      {query.isPending && <p role="status">{t("loadingVersions")}</p>}
      {query.isError && (
        <Alert variant="destructive">
          <AlertTitle>{t("loadHistoryFailed")}</AlertTitle>
          <AlertDescription>
            <Button variant="outline" onClick={() => void query.refetch()}>
              {t("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {query.isSuccess && versions.length === 0 && <p className="text-sm text-muted-foreground">{t("noVersions")}</p>}
      <div className={editing ? "min-w-0" : "grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(220px,280px)]"}>
        {!editing && versions.length > 0 && (
          <aside
            className="min-w-0 space-y-2 rounded-lg border p-3 lg:col-start-2 lg:row-start-1"
            aria-label={t("versionHistory")}
          >
            <h3 className="text-sm font-semibold">{t("versionHistory")}</h3>
            <div className="max-h-80 space-y-1 overflow-y-auto">
              {versions.toReversed().map((version) => (
                <Button
                  key={version.id}
                  type="button"
                  variant="ghost"
                  aria-label={t("viewVersion", { version: version.version })}
                  aria-pressed={current?.id === version.id}
                  className="h-auto min-h-12 w-full justify-start whitespace-normal px-2 py-2 text-left aria-pressed:bg-muted"
                  onClick={() => {
                    setConfirmed(false);
                    setSelection({ id: version.id, mode: "view" });
                  }}
                >
                  <span className="min-w-0 flex-1 space-y-1">
                    <span className="block font-medium">{t("version", { version: version.version })}</span>
                    <span className="block break-words text-xs text-muted-foreground">
                      {version.activatedAt.slice(0, 10)}
                    </span>
                  </span>
                  <Badge variant="secondary">{version.status === "ACTIVE" ? t("active") : t("superseded")}</Badge>
                  <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
                </Button>
              ))}
            </div>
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

"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSDK } from "@taskmigo/sdk-react";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { Plus } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { z } from "zod";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import type { CallAction, DataSource } from "../../definition.ts";
import { callOperation, readRows } from "../../operations.ts";
import { resolveReferences } from "../../references.ts";
import { panel } from "../panel.ts";
import { NewVersion } from "./NewVersion.tsx";
import { schemaVersion } from "./schema-draft.ts";
import { SchemaSnapshot } from "./SchemaSnapshot.tsx";
import { VersionBadge } from "./VersionBadge.tsx";

const listedVersion = schemaVersion.pick({ id: true, version: true, status: true, activatedAt: true });

export interface VersionHistoryContent {
  /** Lists the versions, oldest first. */
  versions: DataSource;
  /** Reads one version. Its input refers to `$version`. */
  version: DataSource;
  /** Lists the fields that a version can have. */
  registry: DataSource;
  activate: CallAction;
  title: string;
  description: string;
  createLabel: string;
  failed: string;
}

type Selection = { id: string; mode: "view" | "edit" };

/** Reads the versions with the operations that the page file names. */
function useVersions({ versions, version }: VersionHistoryContent) {
  const sdk = useSDK();

  const list = async (signal?: AbortSignal | undefined) => {
    const { rows } = await readRows(sdk, versions, signal);

    return z.array(listedVersion).parse(rows);
  };

  const read = async (id: string, signal?: AbortSignal | undefined) => {
    const input = resolveReferences(version.input ?? {}, { version: { id } }) as Record<string, unknown>;
    const { data } = await callOperation(sdk, version.operation, input, signal);
    const found = schemaVersion.parse(data);
    if (found.id !== id) {
      throw new Error("Unexpected version.");
    }

    return found;
  };

  const readActive = async () => {
    const listed = await list();
    const active = listed.find(({ status }) => status === "ACTIVE");
    const found = active && (await read(active.id));
    if (found?.status !== "ACTIVE") {
      throw new Error("The active version changed while it was read.");
    }

    return found;
  };

  return { list, read, readActive };
}

function VersionPanel({
  content,
  selection,
  onClose,
  onActivated,
}: {
  content: VersionHistoryContent;
  selection: Selection;
  onClose: () => void;
  onActivated: (id: string) => void;
}) {
  const t = useTranslations("components.schema.history");
  const { read, readActive } = useVersions(content);

  const query = useQuery({
    queryKey: ["apps", content.version.operation, content.version.input, selection.id],
    gcTime: 0,
    queryFn: async ({ signal }) => read(selection.id, signal),
  });

  if (query.data && selection.mode === "edit") {
    return (
      <NewVersion
        initial={query.data}
        source={content.registry}
        activate={content.activate}
        title={content.createLabel}
        failed={content.failed}
        readActive={readActive}
        onCancel={onClose}
        onActivated={onActivated}
      />
    );
  }

  return (
    <section className={`space-y-4 ${panel}`} aria-label={t("details")}>
      {selection.mode === "edit" && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">{content.createLabel}</h3>
          <Button variant="outline" onClick={onClose}>
            {t("cancel")}
          </Button>
        </div>
      )}
      {query.isPending && <p role="status">{t("loadingVersion")}</p>}
      {query.isError && (
        <Alert variant="destructive">
          <AlertTitle>{t("loadVersionFailed")}</AlertTitle>
          <AlertDescription>
            <Button variant="outline" onClick={() => void query.refetch()}>
              {t("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {query.isSuccess && selection.mode === "view" && <SchemaSnapshot version={query.data} />}
    </section>
  );
}

/** Inspect immutable versions side by side with their history; edit a full snapshot separately. */
export function VersionHistory(content: VersionHistoryContent) {
  const t = useTranslations("components.schema.history");
  const format = useFormatter();
  const client = useQueryClient();
  const [selection, setSelection] = useState<Selection>();
  const [confirmed, setConfirmed] = useState(false);
  const { list } = useVersions(content);

  const query = useQuery({
    queryKey: ["apps", content.versions.operation, content.versions.input],
    gcTime: 0,
    queryFn: async ({ signal }) => list(signal),
  });

  const versions = query.data ?? [];
  const active = versions.find((version) => version.status === "ACTIVE");
  const current = selection ?? (active ? { id: active.id, mode: "view" as const } : undefined);
  const editing = current?.mode === "edit";

  function activated(id: string) {
    setSelection({ id, mode: "view" });
    setConfirmed(true);
    void client.invalidateQueries({ queryKey: ["apps"] });
  }

  return (
    <section className="min-w-0 space-y-4">
      {!editing && (
        <ListHeading
          headingLevel="h2"
          title={content.title}
          description={content.description}
          action={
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
              {content.createLabel}
            </Button>
          }
        />
      )}
      {confirmed && (
        <p role="status" className="text-sm">
          {content.activate.onSuccess?.message}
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
                        {format.dateTime(new Date(version.activatedAt), { dateStyle: "medium" })}
                      </span>
                    </span>
                    <VersionBadge status={version.status} />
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
              content={content}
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

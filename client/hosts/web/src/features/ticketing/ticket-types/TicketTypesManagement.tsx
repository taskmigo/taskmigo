"use client";

import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { AdministrationTable } from "../AdministrationTable";
import { LifecycleBadge } from "../LifecycleBadge";
import { panel, panelActions } from "../panel";
import type { DataTableFeatures } from "@taskmigo/ui/DataTable";
import { FormInput } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Plus } from "lucide-react";
import Link from "next/link";
import { createColumnHelper } from "@tanstack/react-table";
import type { ticketTypeListEnvelope } from "@taskmigo/protocol";
import type { z } from "zod";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMemo, useState, type FormEvent } from "react";
import { ticketTypePath } from "#/routes.ts";
import { knownMessage } from "#/internal/shared/known-message.ts";
import { useSDK } from "@taskmigo/sdk-react";
import { useQuery } from "@tanstack/react-query";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useSessionRecovery } from "#/internal/runtime/session/session-recovery.ts";
import { TicketTypeBadge } from "./TicketTypeBadge";
import { TicketTemplateEditor } from "./TicketTemplateEditor";
import { serializeField, templateValid, type TemplateDraftField } from "./ticket-template-management-model";
import { useTicketFields } from "#/features/ticketing/ticket-fields/ticket-field-queries.ts";
import { typeMutationFailure } from "./ticket-type-management-model";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useUnsavedChanges, useWarnBeforeLeaving } from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";

type TicketTypeRow = z.infer<typeof ticketTypeListEnvelope>["data"][number];

const columnHelper = createColumnHelper<DataTableFeatures, TicketTypeRow>();

function CreateTypeForm({ onCancel }: { onCancel: () => void }) {
  const t = useTranslations("ticketTypes.create");
  const failures = useTranslations("ticketTypes.failure");
  const sdk = useSDK();
  const recoverSession = useSessionRecovery();
  const errorText = useErrorText();
  const router = useRouter();
  const registry = useTicketFields();
  const [key, setKey] = useState("");
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<TemplateDraftField[]>([]);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string>();

  const { release } = useUnsavedChanges();
  useWarnBeforeLeaving(() => key !== "" || name !== "" || selected.length > 0);

  const selectionsValid = templateValid(selected, registry.data?.data ?? []);

  const canCreate =
    !!key.trim() &&
    !!name.trim() &&
    !registry.isPending &&
    (selected.length === 0 || registry.isSuccess) &&
    selectionsValid &&
    !saving;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canCreate) {
      return;
    }
    setSaving(true);
    setFailure(undefined);
    try {
      const response = unwrapSdkResult(
        await sdk.ticketTypes.create({ key, name, fields: selected.map((field) => serializeField(field)) }),
      );

      const created = response.data;
      release();
      router.push(ticketTypePath(created.id));
    } catch (error) {
      if (!recoverSession(error)) {
        setFailure(errorText(error, failures(typeMutationFailure(error))));
      }
      setSaving(false);
    }
  }

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
      <form className="space-y-6" onSubmit={submit}>
        <div className={`space-y-4 ${panel}`}>
          <h2 className="font-semibold">{t("properties")}</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="min-w-0 space-y-2">
              <Label htmlFor="new-type-key">{t("key")}</Label>
              <FormInput
                id="new-type-key"
                value={key}
                required
                disabled={saving}
                onChange={(event) => setKey(event.target.value)}
              />
              <p className="text-sm text-muted-foreground">{t("keyHelp")}</p>
            </div>
            <div className="min-w-0 space-y-2">
              <Label htmlFor="new-type-name">{t("name")}</Label>
              <FormInput
                id="new-type-name"
                value={name}
                required
                disabled={saving}
                onChange={(event) => setName(event.target.value)}
              />
            </div>
          </div>
        </div>
        <section className="space-y-4" aria-labelledby="initial-template">
          <div className="space-y-1">
            <h2 id="initial-template" className="font-semibold">
              {t("initialTemplate")}
            </h2>
            <p className="text-sm text-muted-foreground">{t("initialTemplateHelp")}</p>
          </div>
          <TicketTemplateEditor fields={selected} registry={registry} disabled={saving} onChange={setSelected} />
        </section>
        {failure && (
          <Alert variant="destructive">
            <AlertTitle>{t("failed")}</AlertTitle>
            <AlertDescription>{failure}</AlertDescription>
          </Alert>
        )}
        <div className={`border-t pt-4 ${panelActions}`}>
          <Button variant="outline" disabled={saving} onClick={onCancel}>
            {t("cancel")}
          </Button>
          <Button type="submit" disabled={!canCreate}>
            {saving ? t("creating") : t("title")}
          </Button>
        </div>
      </form>
    </section>
  );
}

export function TicketTypesManagement() {
  const [creating, setCreating] = useState(false);
  if (creating) {
    return <CreateTypeForm onCancel={() => setCreating(false)} />;
  }

  return <TicketTypeList onCreate={() => setCreating(true)} />;
}

function TicketTypeList({ onCreate }: { onCreate: () => void }) {
  const errorText = useErrorText();
  const t = useTranslations("ticketTypes.list");
  const statusLabels = useTranslations("ticketAdministration");

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("name", {
          header: t("name"),
          enableHiding: false,
          meta: {
            label: t("name"),
            filter: { kind: "text" },
            cellClassName: "max-w-0 w-full whitespace-normal wrap-anywhere md:w-1/2",
          },
          cell: ({ row }) => (
            <Link
              className="inline-flex min-h-11 max-w-full items-center text-primary hover:underline"
              href={ticketTypePath(row.original.id)}
            >
              <TicketTypeBadge type={row.original} surface="card" />
            </Link>
          ),
        }),
        columnHelper.accessor("key", {
          header: t("key"),
          meta: { label: t("key"), filter: { kind: "text" } },
          cell: ({ getValue }) => getValue() ?? "—",
        }),
        columnHelper.accessor("status", {
          header: t("status"),
          meta: {
            label: t("status"),
            filter: {
              kind: "select",
              anyLabel: statusLabels("anyStatus"),
              options: ["ACTIVE", "RETIRED"].map((value) => ({ value, label: knownMessage(statusLabels, value) })),
            },
          },
          cell: ({ getValue }) => <LifecycleBadge status={getValue()} label={knownMessage(statusLabels, getValue())} />,
        }),
      ]),
    [t, statusLabels],
  );

  const sdk = useSDK();

  const query = useQuery({
    queryKey: ["ticketTypes"],
    gcTime: 0,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.ticketTypes.list({ signal })),
  });

  return (
    <section className="space-y-6">
      <ListHeading
        title={t("title")}
        description={t("description")}
        action={
          <Button onClick={onCreate}>
            <Plus />
            {t("create")}
          </Button>
        }
      />
      <AdministrationTable
        resource="ticketTypes"
        columns={columns}
        data={query.data?.data}
        status={{
          skeleton: true,
          loading: query.isPending,
          error: errorText(query.error),
          retry: () => void query.refetch(),
        }}
      />
    </section>
  );
}

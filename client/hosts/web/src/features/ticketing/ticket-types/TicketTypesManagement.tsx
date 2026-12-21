"use client";

import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Badge } from "@taskmigo/ui/Badge";
import { Button } from "@taskmigo/ui/Button";
import { AdministrationTable, LifecycleBadge } from "../AdministrationTable";
import type { DataTableFeatures } from "@taskmigo/ui/DataTable";
import { FormInput, FormSelectTrigger } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@taskmigo/ui/Tabs";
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
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useSessionRecovery } from "#/internal/runtime/session/session-recovery.ts";
import { TicketTypeBadge, TicketTypeIdentityIcon } from "./TicketTypeBadge";
import { TicketTemplateHistory } from "./TicketTemplateHistory";
import { TicketTemplateEditor } from "./TicketTemplateEditor";
import { serializeField, templateValid, type TemplateDraftField } from "./ticket-template-management-model";
import { useTicketFields } from "#/features/ticketing/ticket-fields/ticket-field-queries.ts";
import { TicketTypeAppearanceForm } from "./TicketTypeAppearanceForm";
import {
  typeMutationFailure,
  typeStatus,
  typeUpdate,
  type ManagedTicketType,
  type TypeStatus,
} from "./ticket-type-management-model";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";

type TicketTypeRow = z.infer<typeof ticketTypeListEnvelope>["data"][number];

const columnHelper = createColumnHelper<DataTableFeatures, TicketTypeRow>();

function CreateTypeForm({ onCancel }: { onCancel: () => void }) {
  const t = useTranslations("ticketTypes.create");
  const failures = useTranslations("ticketTypes.failure");
  const sdk = useSDK();
  const recoverSession = useSessionRecovery();
  const router = useRouter();
  const registry = useTicketFields();
  const [key, setKey] = useState("");
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<TemplateDraftField[]>([]);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string>();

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
      router.push(ticketTypePath(created.id));
    } catch (error) {
      if (!recoverSession(error)) {
        setFailure(failures(typeMutationFailure(error)));
      }
      setSaving(false);
    }
  }

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
      <form className="space-y-6" onSubmit={submit}>
        <div className="space-y-4 rounded-lg border p-4">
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
        <div className="space-y-4 rounded-lg border p-4">
          <div className="space-y-1">
            <h2 className="font-semibold">{t("initialTemplate")}</h2>
            <p className="text-sm text-muted-foreground">{t("initialTemplateHelp")}</p>
          </div>
          <TicketTemplateEditor fields={selected} registry={registry} disabled={saving} onChange={setSelected} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={!canCreate}>
            {saving ? t("creating") : t("title")}
          </Button>
          <Button type="button" variant="outline" disabled={saving} onClick={onCancel}>
            {t("cancel")}
          </Button>
        </div>
        {failure && (
          <Alert variant="destructive">
            <AlertTitle>{t("failed")}</AlertTitle>
            <AlertDescription>{failure}</AlertDescription>
          </Alert>
        )}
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

const statusValues = ["ACTIVE", "RETIRED"] satisfies TypeStatus[];

function TypeSettings({ initial }: { initial: ManagedTicketType }) {
  const t = useTranslations("ticketTypes.settings");
  const names = useTranslations("ticketTypes.statusName");
  const statusLabels = useTranslations("ticketTypes.status");
  const failures = useTranslations("ticketTypes.failure");
  const statuses = statusValues.map((value) => ({ value, label: names(value) }));
  const sdk = useSDK();
  const client = useQueryClient();
  const recoverSession = useSessionRecovery();
  const [saved, setSaved] = useState(initial);
  const [name, setName] = useState(initial.name);
  const [status, setStatus] = useState(initial.status);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string>();
  const [confirmed, setConfirmed] = useState(false);
  const patch = typeUpdate(saved, name, status);
  const changed = Object.keys(patch).length > 0;
  const valid = !!name.trim() && changed && !saving;

  function clearFeedback() {
    setFailure(undefined);
    setConfirmed(false);
  }

  async function persist() {
    if (!valid) {
      return;
    }
    setSaving(true);
    setConfirming(false);
    clearFeedback();
    try {
      const updated = unwrapSdkResult(await sdk.ticketTypes.update({ id: saved.id, patch })).data;
      if (updated.id !== saved.id || updated.key !== saved.key) {
        throw new Error("Unexpected Ticket Type identity.");
      }
      setSaved(updated);
      setName(updated.name);
      setStatus(updated.status);
      setConfirmed(true);
      void client.invalidateQueries({ queryKey: ["ticketTypes", saved.id], exact: true });
      void client.invalidateQueries({ queryKey: ["ticketTypes"], exact: true });
    } catch (error) {
      if (!recoverSession(error)) {
        setFailure(failures(typeMutationFailure(error)));
      }
    } finally {
      setSaving(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || confirming) {
      return;
    }
    if (saved.status === "ACTIVE" && status === "RETIRED") {
      setConfirming(true);
    } else {
      void persist();
    }
  }

  return (
    <>
      <form className="space-y-4 rounded-lg border p-4" onSubmit={submit}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">{t("properties")}</h2>
          <Badge variant="secondary">{statusLabels(saved.status)}</Badge>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="min-w-0 space-y-2">
            <Label htmlFor="type-key">{t("key")}</Label>
            <FormInput id="type-key" value={saved.key} readOnly />
          </div>
          <div className="min-w-0 space-y-2">
            <Label htmlFor="type-name">{t("name")}</Label>
            <FormInput
              id="type-name"
              value={name}
              required
              disabled={saving || confirming}
              onChange={(event) => {
                setName(event.target.value);
                clearFeedback();
              }}
            />
          </div>
          <div className="min-w-0 space-y-2">
            <Label htmlFor="type-status">{t("status")}</Label>
            <Select
              items={statuses}
              value={status}
              disabled={saving || confirming}
              onValueChange={(value) => {
                const parsed = typeStatus.safeParse(value);
                if (parsed.success) {
                  setStatus(parsed.data);
                  clearFeedback();
                }
              }}
            >
              <FormSelectTrigger id="type-status">
                <SelectValue />
              </FormSelectTrigger>
              <SelectContent>
                {statuses.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {saved.status === "RETIRED" && <p className="text-sm text-muted-foreground">{t("retiredNote")}</p>}
          </div>
        </div>
        {confirming ? (
          <div className="space-y-3 rounded-lg border p-3">
            <p role="alert" className="text-sm">
              {t("retireConfirm")}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={() => void persist()}>
                {t("confirmRetirement")}
              </Button>
              <Button type="button" variant="outline" onClick={() => setConfirming(false)}>
                {t("keepEditing")}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" disabled={!valid}>
              {saving ? t("saving") : t("save")}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={!changed || saving}
              onClick={() => {
                setName(saved.name);
                setStatus(saved.status);
                clearFeedback();
              }}
            >
              {t("cancel")}
            </Button>
          </div>
        )}
        {confirmed && (
          <p role="status" className="text-sm">
            {t("saved")}
          </p>
        )}
        {failure && (
          <Alert variant="destructive">
            <AlertTitle>{t("saveFailed")}</AlertTitle>
            <AlertDescription>{failure}</AlertDescription>
          </Alert>
        )}
      </form>
      <TicketTypeAppearanceForm type={saved} />
    </>
  );
}

export function TicketTypeManagementDetails({ id }: { id: string }) {
  const t = useTranslations("ticketTypes.details");
  const names = useTranslations("ticketTypes.statusName");
  const sdk = useSDK();

  const resource = useQuery({
    queryKey: ["ticketTypes", id],
    gcTime: 0,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.ticketTypes.get({ id }, { signal })),
  });

  const data = resource.data?.data;

  if (resource.isPending) {
    return <p role="status">{t("loading")}</p>;
  }
  if (!data) {
    return (
      <Alert variant="destructive">
        <AlertTitle>{t("loadFailed")}</AlertTitle>
        <AlertDescription>
          <Button variant="outline" onClick={() => void resource.refetch()}>
            {t("retry")}
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <section key={data.id} className="min-w-0 space-y-5">
      <header className="flex items-center gap-3">
        <TicketTypeIdentityIcon type={data} />
        <div className="min-w-0 flex-1 space-y-1">
          <h1 className="break-words text-2xl font-semibold tracking-tight">{data.name}</h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span className="break-all">{data.key}</span>
            <Badge variant="secondary">{names(data.status)}</Badge>
          </div>
        </div>
      </header>
      <Tabs defaultValue="general">
        <TabsList aria-label={t("settings")}>
          <TabsTrigger value="general">{t("general")}</TabsTrigger>
          <TabsTrigger value="templates">{t("templates")}</TabsTrigger>
        </TabsList>
        <TabsContent value="general" keepMounted>
          <div className="space-y-4">
            <TypeSettings initial={data} />
          </div>
        </TabsContent>
        <TabsContent value="templates" keepMounted>
          <TicketTemplateHistory ticketTypeId={id} />
        </TabsContent>
      </Tabs>
    </section>
  );
}

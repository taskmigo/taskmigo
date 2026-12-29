"use client";

import { changeActions } from "#/features/shared/ui-access/actions.ts";
import { useShown } from "#/internal/shared/ui-access/ui-access-context.ts";
import { useForm, useSelector } from "@tanstack/react-form";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { AdministrationTable } from "../AdministrationTable";
import { LifecycleBadge } from "../LifecycleBadge";
import { panel, panelActions } from "../panel";
import type { DataTableFeatures } from "@taskmigo/ui/DataTable";
import { FormInput } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Plus } from "lucide-react";
import { createColumnHelper } from "@tanstack/react-table";
import type { ticketTypeListEnvelope } from "@taskmigo/protocol";
import type { z } from "zod";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { WorkLink } from "#/internal/runtime/organization/WorkLink.tsx";
import { Form } from "#/internal/shared/Form.tsx";
import { useReadOnlyWork, useWorkPath } from "#/internal/runtime/organization/work-organization.ts";
import { ticketTypePath } from "#/routes.ts";
import { knownMessage } from "#/internal/shared/known-message.ts";
import { useSDK } from "@taskmigo/sdk-react";
import { useQuery } from "@tanstack/react-query";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { isExpiredSession, unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { TicketTypeBadge } from "./TicketTypeBadge";
import { TicketTemplateEditor } from "./TicketTemplateEditor";
import { serializeField, templateValid, type TemplateDraftField } from "./ticket-template-management-model";
import { hasDateTime } from "#/features/ticketing/tickets/ticket-form-values.ts";
import { FormTimeZoneContext, useFormTimeZone } from "#/features/account/time-zone/use-time-zone.ts";
import { useTicketFields } from "#/features/ticketing/ticket-fields/ticket-field-queries.ts";
import { typeMutationFailure } from "./ticket-type-management-model";
import { useCreateTicketType } from "./ticket-type-queries";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useUnsavedChanges, useWarnBeforeLeaving } from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";

type TicketTypeRow = z.infer<typeof ticketTypeListEnvelope>["data"][number];

const emptyType: { key: string; name: string; fields: TemplateDraftField[] } = { key: "", name: "", fields: [] };

const requireKeyAndName = ({ value }: { value: typeof emptyType }) =>
  value.key.trim() && value.name.trim() ? undefined : "blank";

const columnHelper = createColumnHelper<DataTableFeatures, TicketTypeRow>();

function CreateTypeForm({ onCancel }: { onCancel: () => void }) {
  const workPath = useWorkPath();
  const t = useTranslations("ticketTypes.create");
  const failures = useTranslations("ticketTypes.failure");
  const errorText = useErrorText();
  const router = useRouter();
  const readOnly = useReadOnlyWork();
  const registry = useTicketFields();
  const mutation = useCreateTicketType();
  const { release } = useUnsavedChanges();

  const form = useForm({
    defaultValues: emptyType,
    validators: { onMount: requireKeyAndName, onChange: requireKeyAndName },
    onSubmit: async ({ value: { key, name, fields } }) => {
      // The mutation keeps the error, and the form keeps every entered value.
      await mutation
        .mutateAsync(
          { key, name, fields: fields.map((field) => serializeField(field)) },
          {
            onSuccess: (created) => {
              release();
              router.push(workPath(ticketTypePath(created.id)));
            },
          },
        )
        .catch(() => {});
    },
  });

  useWarnBeforeLeaving(() => !form.state.isDefaultValue);

  const canSubmit = useSelector(form.store, (state) => state.canSubmit);
  const selected = useSelector(form.store, (state) => state.values.fields);

  const timeZone = useFormTimeZone(hasDateTime(selected));

  // Depends on the registry, which loads apart from the form, so it cannot be a validator of the form.
  const selectionUsable =
    !registry.isPending &&
    (selected.length === 0 || registry.isSuccess) &&
    templateValid(selected, registry.data?.data ?? []);

  // Stays set after success, until the page of the new Type opens.
  const saving = mutation.isPending || mutation.isSuccess;
  const failure = mutation.isError && !isExpiredSession(mutation.error);

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
      <Form form={form} className="space-y-6">
        <div className={`space-y-4 ${panel}`}>
          <h2 className="font-semibold">{t("properties")}</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="min-w-0 space-y-2">
              <Label htmlFor="new-type-key">{t("key")}</Label>
              <form.Field name="key">
                {(field) => (
                  <FormInput
                    id="new-type-key"
                    value={field.state.value}
                    required
                    disabled={saving}
                    onChange={(event) => field.handleChange(event.target.value)}
                  />
                )}
              </form.Field>
              <p className="text-sm text-muted-foreground">{t("keyHelp")}</p>
            </div>
            <div className="min-w-0 space-y-2">
              <Label htmlFor="new-type-name">{t("name")}</Label>
              <form.Field name="name">
                {(field) => (
                  <FormInput
                    id="new-type-name"
                    value={field.state.value}
                    required
                    disabled={saving}
                    onChange={(event) => field.handleChange(event.target.value)}
                  />
                )}
              </form.Field>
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
          <form.Field name="fields">
            {(field) => (
              <FormTimeZoneContext value={timeZone}>
                <TicketTemplateEditor
                  fields={field.state.value}
                  registry={registry}
                  disabled={saving}
                  onChange={field.handleChange}
                />
              </FormTimeZoneContext>
            )}
          </form.Field>
        </section>
        {failure && (
          <Alert variant="destructive">
            <AlertTitle>{t("failed")}</AlertTitle>
            <AlertDescription>
              {errorText(mutation.error, failures(typeMutationFailure(mutation.error)))}
            </AlertDescription>
          </Alert>
        )}
        <div className={`border-t pt-4 ${panelActions}`}>
          <Button variant="outline" disabled={saving} onClick={onCancel}>
            {t("cancel")}
          </Button>
          <Button type="submit" disabled={!canSubmit || !selectionUsable || saving || readOnly}>
            {saving ? t("creating") : t("title")}
          </Button>
        </div>
      </Form>
    </section>
  );
}

export function TicketTypesManagement() {
  const [creating, setCreating] = useState(false);
  const canCreate = useShown(changeActions.createTicketType);
  if (creating && canCreate) {
    return <CreateTypeForm onCancel={() => setCreating(false)} />;
  }

  return <TicketTypeList onCreate={() => setCreating(true)} />;
}

function TicketTypeList({ onCreate }: { onCreate: () => void }) {
  const errorText = useErrorText();
  const readOnly = useReadOnlyWork();
  const canCreate = useShown(changeActions.createTicketType);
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
            <WorkLink
              className="inline-flex min-h-11 max-w-full items-center text-primary hover:underline"
              href={ticketTypePath(row.original.id)}
            >
              <TicketTypeBadge type={row.original} surface="card" />
            </WorkLink>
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
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.ticketTypes.list({}, { signal })),
  });

  return (
    <section className="space-y-6">
      <ListHeading
        title={t("title")}
        description={t("description")}
        action={
          canCreate &&
          !readOnly && (
            <Button onClick={onCreate}>
              <Plus />
              {t("create")}
            </Button>
          )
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

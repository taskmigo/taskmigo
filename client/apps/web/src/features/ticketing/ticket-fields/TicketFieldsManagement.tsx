"use client";

import { useForm } from "@tanstack/react-form";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  FormInput,
  FormSelectTrigger,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectValue,
  formLinkVariants,
} from "@taskmigo/ui";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { routes, ticketFieldPath } from "#/routes.ts";
import { ResourceListView, type ResourceDefinition } from "#/host/components/ResourceList.tsx";
import {
  fieldDataType,
  fieldKeyPattern,
  fieldMutationFailure,
  validFieldKey,
  validFieldLabel,
  type FieldDataType,
  type FieldDetails,
} from "./ticket-field-management-model";
import { useCreateTicketField, useRenameTicketField, useTicketField, useTicketFields } from "./ticket-field-queries";

const fieldDefinition = {
  title: "Ticket fields",
  description: "Shared field definitions available to templates.",
  endpoint: "ticket-fields",
  detailPath: ticketFieldPath,
  columns: [
    { key: "label", label: "Name", presentation: "link" },
    { key: "key", label: "Key" },
    { key: "dataType", label: "Data type" },
    { key: "status", label: "Status", presentation: "badge" },
  ],
} satisfies ResourceDefinition;

const options = fieldDataType.options.map((value) => ({ value, label: value }));

function CreateFieldForm({ onCancel }: { onCancel: () => void }) {
  const router = useRouter();
  const mutation = useCreateTicketField();

  const defaultValues: { key: string; label: string; dataType: FieldDataType | "" } = {
    key: "",
    label: "",
    dataType: "",
  };

  const form = useForm({
    defaultValues,
    validators: {
      onChange: ({ value }) =>
        validFieldKey(value.key) && validFieldLabel(value.label) && value.dataType
          ? undefined
          : "Invalid field definition.",
    },
    onSubmit: async ({ value }) => {
      if (!value.dataType) {
        return;
      }
      try {
        const created = await mutation.mutateAsync({ ...value, dataType: value.dataType });
        router.push(ticketFieldPath(created.id));
      } catch {
        // Mutation state retains the error and the form retains its values.
        return;
      }
    },
  });

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Create ticket field</h1>
      <form
        className="space-y-6"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <div className="space-y-4 rounded-lg border p-4">
          <h2 className="font-semibold">Properties</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <form.Field name="key">
              {(field) => (
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="new-field-key">Key</Label>
                  <FormInput
                    id="new-field-key"
                    value={field.state.value}
                    required
                    maxLength={200}
                    pattern={fieldKeyPattern}
                    aria-describedby="new-field-key-help"
                    disabled={mutation.isPending}
                    onBlur={field.handleBlur}
                    onChange={(event) => {
                      mutation.reset();
                      field.handleChange(event.target.value);
                    }}
                  />
                  <p id="new-field-key-help" className="text-sm text-muted-foreground">
                    Start with a letter; use letters, digits and underscores. The key cannot be changed after creation.
                  </p>
                </div>
              )}
            </form.Field>
            <form.Field name="label">
              {(field) => (
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="new-field-name">Name</Label>
                  <FormInput
                    id="new-field-name"
                    value={field.state.value}
                    required
                    maxLength={200}
                    disabled={mutation.isPending}
                    onBlur={field.handleBlur}
                    onChange={(event) => {
                      mutation.reset();
                      field.handleChange(event.target.value);
                    }}
                  />
                </div>
              )}
            </form.Field>
            <form.Field name="dataType">
              {(field) => (
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="new-field-data-type">Data type</Label>
                  <Select
                    items={options}
                    value={field.state.value}
                    required
                    disabled={mutation.isPending}
                    onValueChange={(value) => {
                      const parsed = fieldDataType.safeParse(value);
                      mutation.reset();
                      field.handleChange(parsed.success ? parsed.data : "");
                    }}
                  >
                    <FormSelectTrigger id="new-field-data-type" aria-describedby="new-field-type-help">
                      <SelectValue placeholder="Choose a data type" />
                    </FormSelectTrigger>
                    <SelectContent>
                      {options.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p id="new-field-type-help" className="text-sm text-muted-foreground">
                    The data type cannot be changed after creation.
                  </p>
                </div>
              )}
            </form.Field>
          </div>
        </div>
        <form.Subscribe selector={(state) => [state.values, state.canSubmit, state.isSubmitting] as const}>
          {([values, canSubmit, submitting]) => (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="submit"
                disabled={
                  !canSubmit ||
                  submitting ||
                  mutation.isPending ||
                  !validFieldKey(values.key) ||
                  !validFieldLabel(values.label) ||
                  !values.dataType
                }
              >
                {submitting ? "Creating…" : "Create ticket field"}
              </Button>
              <Button type="button" variant="outline" disabled={submitting || mutation.isPending} onClick={onCancel}>
                Cancel
              </Button>
            </div>
          )}
        </form.Subscribe>
        {mutation.isError && (
          <Alert variant="destructive">
            <AlertTitle>Unable to create ticket field</AlertTitle>
            <AlertDescription>{fieldMutationFailure(mutation.error)}</AlertDescription>
          </Alert>
        )}
      </form>
    </section>
  );
}

function TicketFieldsList({ onCreate }: { onCreate: () => void }) {
  const query = useTicketFields();
  const result = query.isSuccess ? { value: query.data } : undefined;
  const current = query.isError ? { error: query.error.message } : result;

  return (
    <ResourceListView
      definition={fieldDefinition}
      current={current}
      retry={() => void query.refetch()}
      action={
        <Button onClick={onCreate}>
          <Plus />
          Create ticket field
        </Button>
      }
    />
  );
}

export function TicketFieldsManagement() {
  const [creating, setCreating] = useState(false);
  if (creating) {
    return <CreateFieldForm onCancel={() => setCreating(false)} />;
  }

  return <TicketFieldsList onCreate={() => setCreating(true)} />;
}

function FieldProperties({ saved }: { saved: FieldDetails }) {
  const mutation = useRenameTicketField(saved);

  const form = useForm({
    defaultValues: { label: saved.label },
    validators: {
      onChange: ({ value }) => (validFieldLabel(value.label) ? undefined : "Enter a nonblank name."),
    },
    onSubmit: async ({ value, formApi }) => {
      if (value.label === saved.label) {
        return;
      }
      try {
        const updated = await mutation.mutateAsync(value.label);
        formApi.reset({ label: updated.label });
      } catch {
        // Mutation state retains the error and the form retains its values.
        return;
      }
    },
  });

  return (
    <>
      <form
        className="space-y-4 rounded-lg border p-4"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Properties</h2>
          <Badge variant="secondary">{saved.status}</Badge>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="min-w-0 space-y-2">
            <Label htmlFor="field-key">Key</Label>
            <FormInput id="field-key" value={saved.key} readOnly />
          </div>
          <form.Field name="label">
            {(field) => (
              <div className="min-w-0 space-y-2">
                <Label htmlFor="field-name">Name</Label>
                <FormInput
                  id="field-name"
                  value={field.state.value}
                  required
                  maxLength={200}
                  disabled={mutation.isPending}
                  onBlur={field.handleBlur}
                  onChange={(event) => {
                    mutation.reset();
                    field.handleChange(event.target.value);
                  }}
                />
              </div>
            )}
          </form.Field>
          <div className="min-w-0 space-y-2">
            <Label htmlFor="field-data-type">Data type</Label>
            <FormInput id="field-data-type" value={saved.dataType} readOnly />
          </div>
        </div>
        {saved.status === "ARCHIVED" && (
          <p className="text-sm text-muted-foreground">
            Archived Fields cannot be added to new Templates. Existing Templates and Tickets are preserved.
          </p>
        )}
        <form.Subscribe selector={(state) => [state.values.label, state.canSubmit, state.isSubmitting] as const}>
          {([label, canSubmit, submitting]) => (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="submit"
                disabled={
                  !canSubmit || submitting || mutation.isPending || label === saved.label || !validFieldLabel(label)
                }
              >
                {submitting ? "Saving…" : "Save changes"}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={label === saved.label || submitting || mutation.isPending}
                onClick={() => {
                  form.reset({ label: saved.label });
                  mutation.reset();
                }}
              >
                Cancel
              </Button>
            </div>
          )}
        </form.Subscribe>
        {mutation.isSuccess && (
          <p role="status" className="text-sm">
            Ticket field saved.
          </p>
        )}
        {mutation.isError && (
          <Alert variant="destructive">
            <AlertTitle>Unable to save ticket field</AlertTitle>
            <AlertDescription>{fieldMutationFailure(mutation.error)}</AlertDescription>
          </Alert>
        )}
      </form>
      <section className="space-y-4 rounded-lg border p-4">
        <h2 className="font-semibold">Query capabilities</h2>
        <dl className="space-y-3 text-sm">
          <div className="space-y-1">
            <dt className="text-muted-foreground">Operators</dt>
            <dd className="break-words">{saved.operators.join(", ") || "None"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Sortable</dt>
            <dd>{saved.sortable ? "Yes" : "No"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Nullable</dt>
            <dd>{saved.nullable ? "Yes" : "No"}</dd>
          </div>
        </dl>
      </section>
    </>
  );
}

export function TicketFieldManagementDetails({ id }: { id: string }) {
  const query = useTicketField(id);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Ticket field</h1>
        <Link href={routes.ticketFields} className={formLinkVariants("ghost")}>
          Back to ticket fields
        </Link>
      </div>
      {query.isPending && <p role="status">Loading ticket field…</p>}
      {query.isError && (
        <Alert variant="destructive">
          <AlertTitle>Unable to load ticket field</AlertTitle>
          <AlertDescription>
            {query.error.message}
            <Button variant="outline" onClick={() => void query.refetch()}>
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {query.isSuccess && <FieldProperties key={query.data.id} saved={query.data} />}
    </section>
  );
}

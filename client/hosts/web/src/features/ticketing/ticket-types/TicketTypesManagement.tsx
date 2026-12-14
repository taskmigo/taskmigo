"use client";

import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  DataTable,
  type DataTableFeatures,
  FormInput,
  FormSelectTrigger,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@taskmigo/ui";
import { Plus } from "lucide-react";
import Link from "next/link";
import { createColumnHelper } from "@tanstack/react-table";
import type { ticketTypeListEnvelope } from "@taskmigo/protocol";
import type { z } from "zod";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ticketTypePath } from "#/routes.ts";
import { useSDK } from "@taskmigo/sdk-react";
import { useQuery } from "@tanstack/react-query";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useSessionRecovery } from "#/internal/runtime/session/session-recovery.ts";
import { TicketTypeBadge } from "./TicketTypeBadge";
import type { RegisteredField } from "#/features/ticketing/ticket-fields/ticket-field-management-model.ts";
import { useTicketFields } from "#/features/ticketing/ticket-fields/ticket-field-queries.ts";
import { TicketTypeAppearanceForm } from "./TicketTypeAppearanceForm";
import {
  createTypeInput,
  typeMutationFailure,
  typeStatus,
  typeUpdate,
  type ManagedTicketType,
  type TypeStatus,
} from "./ticket-type-management-model";

type TicketTypeRow = z.infer<typeof ticketTypeListEnvelope>["data"][number];

const columnHelper = createColumnHelper<DataTableFeatures, TicketTypeRow>();

const columns = columnHelper.columns([
  columnHelper.accessor("name", {
    header: "Name",
    cell: ({ row }) => (
      <Link className="text-primary hover:underline" href={ticketTypePath(row.original.id)}>
        <TicketTypeBadge type={row.original} />
      </Link>
    ),
  }),
  columnHelper.accessor("key", { header: "Key", cell: ({ getValue }) => getValue() ?? "—" }),
  columnHelper.accessor("status", {
    header: "Status",
    cell: ({ getValue }) => <Badge variant="secondary">{getValue()}</Badge>,
  }),
]);

function CreateTypeForm({ onCancel }: { onCancel: () => void }) {
  const sdk = useSDK();
  const recoverSession = useSessionRecovery();
  const router = useRouter();
  const registry = useTicketFields();
  const [key, setKey] = useState("");
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<RegisteredField[]>([]);
  const [fieldId, setFieldId] = useState("");
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string>();

  const activeFields = registry.isSuccess ? registry.data.data.filter((field) => field.status === "ACTIVE") : [];
  const available = activeFields.filter((field) => !selected.some((item) => item.id === field.id));
  const options = available.map((field) => ({ value: field.id, label: field.label + " (" + field.key + ")" }));
  const candidate = available.find((field) => field.id === fieldId);
  const selectionsValid = selected.every((field) => activeFields.some((item) => item.id === field.id));
  const canCreate = !!key.trim() && !!name.trim() && !registry.isPending && selectionsValid && !saving;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canCreate) {
      return;
    }
    setSaving(true);
    setFailure(undefined);
    try {
      const response = unwrapSdkResult(
        await sdk.ticketTypes.create(
          createTypeInput(
            key,
            name,
            selected.map((field) => field.id),
          ),
        ),
      );

      const created = response.data;
      router.push(ticketTypePath(created.id));
    } catch (error) {
      if (!recoverSession(error)) {
        setFailure(typeMutationFailure(error));
      }
      setSaving(false);
    }
  }

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Create ticket type</h1>
      <form className="space-y-6" onSubmit={submit}>
        <div className="space-y-4 rounded-lg border p-4">
          <h2 className="font-semibold">Properties</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="min-w-0 space-y-2">
              <Label htmlFor="new-type-key">Key</Label>
              <FormInput
                id="new-type-key"
                value={key}
                required
                disabled={saving}
                onChange={(event) => setKey(event.target.value)}
              />
              <p className="text-sm text-muted-foreground">The key cannot be changed after creation.</p>
            </div>
            <div className="min-w-0 space-y-2">
              <Label htmlFor="new-type-name">Name</Label>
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
            <h2 className="font-semibold">Initial template</h2>
            <p className="text-sm text-muted-foreground">
              Select registered fields. They use their default labels and are optional.
            </p>
          </div>
          {registry.isPending && <p role="status">Loading ticket fields…</p>}
          {registry.isError && (
            <Alert variant="destructive">
              <AlertTitle>Unable to load ticket fields</AlertTitle>
              <AlertDescription>
                You can retry, or create the type without fields.
                <Button type="button" variant="outline" disabled={saving} onClick={() => void registry.refetch()}>
                  Try again
                </Button>
              </AlertDescription>
            </Alert>
          )}
          {registry.isSuccess && (
            <div className="space-y-2">
              <Label htmlFor="new-type-field">Ticket field</Label>
              <div className="flex flex-wrap items-center gap-2">
                <div className="min-w-0 flex-1">
                  <Select
                    items={options}
                    value={fieldId}
                    disabled={saving || available.length === 0}
                    onValueChange={(value) => setFieldId(value ?? "")}
                  >
                    <FormSelectTrigger id="new-type-field">
                      <SelectValue placeholder="Choose a field" />
                    </FormSelectTrigger>
                    <SelectContent>
                      {options.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  disabled={!candidate || saving}
                  onClick={() => {
                    if (candidate) {
                      setSelected((previous) => [...previous, candidate]);
                      setFieldId("");
                    }
                  }}
                >
                  Add field
                </Button>
              </div>
              {available.length === 0 && (
                <p className="text-sm text-muted-foreground">No more active fields available.</p>
              )}
            </div>
          )}
          {selected.length === 0 ? (
            <p className="text-sm text-muted-foreground">An empty initial Template will be created.</p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {selected.map((field) => (
                <li key={field.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                  <div className="min-w-0 break-words">
                    <p className="font-medium">{field.label}</p>
                    <p className="text-sm text-muted-foreground">
                      {field.key} · {field.dataType}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    aria-label={"Remove " + field.label}
                    disabled={saving}
                    onClick={() => setSelected((previous) => previous.filter((item) => item.id !== field.id))}
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {!selectionsValid && (
            <p role="alert" className="text-sm text-destructive">
              Some selected fields are unavailable. Refresh the registry or remove them before creating the type.
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={!canCreate}>
            {saving ? "Creating…" : "Create ticket type"}
          </Button>
          <Button type="button" variant="outline" disabled={saving} onClick={onCancel}>
            Cancel
          </Button>
        </div>
        {failure && (
          <Alert variant="destructive">
            <AlertTitle>Unable to create ticket type</AlertTitle>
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
  const sdk = useSDK();

  const query = useQuery({
    queryKey: ["ticketTypes"],
    gcTime: 0,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.ticketTypes.list({ signal })),
  });

  return (
    <section className="space-y-6">
      <ListHeading
        title="Ticket types"
        description="The types of work and their active templates."
        action={
          <Button onClick={onCreate}>
            <Plus />
            Create ticket type
          </Button>
        }
      />
      <DataTable
        columns={columns}
        data={query.data?.data}
        loading={query.isPending}
        error={query.error?.message}
        onRetry={() => void query.refetch()}
      />
    </section>
  );
}

const statuses = [
  { value: "ACTIVE", label: "Active" },
  { value: "RETIRED", label: "Retired" },
] satisfies { value: TypeStatus; label: string }[];

function TypeSettings({ initial }: { initial: ManagedTicketType }) {
  const sdk = useSDK();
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
    } catch (error) {
      if (!recoverSession(error)) {
        setFailure(typeMutationFailure(error));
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
          <h2 className="font-semibold">Properties</h2>
          <Badge variant="secondary">{saved.status}</Badge>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="min-w-0 space-y-2">
            <Label htmlFor="type-key">Key</Label>
            <FormInput id="type-key" value={saved.key} readOnly />
          </div>
          <div className="min-w-0 space-y-2">
            <Label htmlFor="type-name">Name</Label>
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
            <Label htmlFor="type-status">Status</Label>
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
            {saved.status === "RETIRED" && (
              <p className="text-sm text-muted-foreground">New Tickets cannot use a retired Type.</p>
            )}
          </div>
        </div>
        {confirming ? (
          <div className="space-y-3 rounded-lg border p-3">
            <p role="alert" className="text-sm">
              Retire this Ticket Type? Existing Tickets and their Templates are preserved, but new Tickets cannot use
              it.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={() => void persist()}>
                Confirm retirement
              </Button>
              <Button type="button" variant="outline" onClick={() => setConfirming(false)}>
                Keep editing
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" disabled={!valid}>
              {saving ? "Saving…" : "Save changes"}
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
              Cancel
            </Button>
          </div>
        )}
        {confirmed && (
          <p role="status" className="text-sm">
            Ticket type saved.
          </p>
        )}
        {failure && (
          <Alert variant="destructive">
            <AlertTitle>Unable to save ticket type</AlertTitle>
            <AlertDescription>{failure}</AlertDescription>
          </Alert>
        )}
      </form>
      <TicketTypeAppearanceForm type={saved} />
    </>
  );
}

export function TicketTypeManagementDetails({ id }: { id: string }) {
  const sdk = useSDK();

  const resource = useQuery({
    queryKey: ["ticketTypes", id],
    gcTime: 0,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.ticketTypes.get({ id }, { signal })),
  });

  const data = resource.data?.data;

  if (resource.isPending) {
    return <p role="status">Loading ticket type…</p>;
  }
  if (resource.isError || !data) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Unable to load ticket type</AlertTitle>
        <AlertDescription>
          <Button variant="outline" onClick={() => void resource.refetch()}>
            Try again
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  return <TypeSettings key={data.id} initial={data} />;
}

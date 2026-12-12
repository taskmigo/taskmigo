"use client";

import {
  Alert,
  AlertDescription,
  AlertTitle,
  FormButton,
  formLinkVariants,
  FormInput,
  FormSelectTrigger,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@taskmigo/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { z } from "zod";
import { routes } from "#/routes.ts";
import { requestWorkspace, ticketType } from "./api";
import { TicketFieldInputs } from "./ticket-field-inputs";
import { readTicketCreation } from "./ticket-form-values";
import { TicketTypeBadge } from "./ticket-type-appearance";
import { useResource } from "./use-resource";

export function CreateTicket() {
  const resource = useResource("ticket-types");
  const router = useRouter();
  const [typeId, setTypeId] = useState("");
  const [failure, setFailure] = useState<string>();
  const [saving, setSaving] = useState(false);
  const parsed =
    resource.current && "value" in resource.current
      ? z.array(ticketType).safeParse(resource.current.value.data)
      : undefined;
  const types = parsed?.success ? parsed.data.filter((type) => type.status === "ACTIVE" && type.currentTemplate) : [];
  const loadFailure = resource.current && "error" in resource.current ? resource.current.error : undefined;
  const selected = types.find((type) => type.id === typeId);
  const fields = selected?.currentTemplate?.fields ?? [];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected?.currentTemplate || saving) {
      return;
    }
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setFailure(undefined);
    try {
      await requestWorkspace("tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticketTypeId: selected.id,
          expectedTemplateVersionId: selected.currentTemplate.id,
          ...readTicketCreation(form, fields),
        }),
      });
      router.push(routes.tickets);
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "Unable to create ticket.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <form className="space-y-4" onSubmit={submit}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Create ticket</h1>
          {types.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <Link href={routes.tickets} className={formLinkVariants("outline")}>
                Cancel
              </Link>
              <FormButton disabled={!selected || saving} type="submit">
                {saving ? "Creating…" : "Create ticket"}
              </FormButton>
            </div>
          )}
        </div>
        {!resource.current && <p role="status">Loading ticket types…</p>}
        {loadFailure && (
          <Alert variant="destructive">
            <AlertTitle>Unable to load ticket types</AlertTitle>
            <AlertDescription>
              {loadFailure}
              <FormButton type="button" variant="outline" className="mt-3" onClick={resource.retry}>
                Try again
              </FormButton>
            </AlertDescription>
          </Alert>
        )}
        {resource.current && !loadFailure && types.length === 0 && (
          <div className="space-y-3">
            <p>No active ticket types are available.</p>
            <Link href={routes.tickets} className={formLinkVariants("outline")}>
              Cancel
            </Link>
          </div>
        )}
        {resource.current && types.length > 0 && (
          <>
            <div className="space-y-2">
              <Label htmlFor="work-title">Title</Label>
              <FormInput id="work-title" name="title" required disabled={saving} />
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="min-w-0 space-y-2">
                <Label htmlFor="ticket-type">Ticket type</Label>
                <Select
                  items={types.map((type) => ({ value: type.id, label: type.name }))}
                  value={typeId}
                  name="ticketTypeId"
                  required
                  disabled={saving}
                  onValueChange={(value) => {
                    setTypeId(value ?? "");
                    setFailure(undefined);
                  }}
                >
                  <FormSelectTrigger
                    id="ticket-type"
                    className="bg-background dark:bg-background dark:hover:bg-background"
                  >
                    <SelectValue>{selected ? <TicketTypeBadge type={selected} /> : "Choose a type"}</SelectValue>
                  </FormSelectTrigger>
                  <SelectContent>
                    {types.map((type) => (
                      <SelectItem key={type.id} value={type.id}>
                        <TicketTypeBadge type={type} surface="popover" />
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="min-w-0 space-y-2">
                <Label htmlFor="work-status">Status</Label>
                <FormInput id="work-status" name="status" required disabled={saving} />
              </div>
              <TicketFieldInputs key={typeId} fields={fields} disabled={saving} />
            </div>
            <TicketFieldInputs key={typeId} fields={fields} markdown disabled={saving} />
            {failure && (
              <Alert variant="destructive">
                <AlertTitle>Unable to create ticket</AlertTitle>
                <AlertDescription>{failure}</AlertDescription>
              </Alert>
            )}
          </>
        )}
      </form>
    </section>
  );
}

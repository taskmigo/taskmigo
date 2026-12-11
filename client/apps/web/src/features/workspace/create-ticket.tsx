"use client";

import {
  Alert,
  AlertDescription,
  AlertTitle,
  FormButton,
  formLinkVariants,
  FormInput,
  FormNativeSelect,
  FormSelectTrigger,
  Label,
  MarkdownEditor,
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
import { isMarkdownDescription, requestWorkspace, ticketType } from "./api";
import { TicketTypeBadge } from "./ticket-type-appearance";
import { useResource } from "./use-resource";

function fieldValue(dataType: string, value: string) {
  switch (dataType) {
    case "NUMBER": {
      return Number(value);
    }
    case "BOOLEAN": {
      return value === "true";
    }
    case "DATETIME": {
      return new Date(value).toISOString();
    }
    default: {
      return value;
    }
  }
}

function fieldInputType(dataType: string) {
  switch (dataType) {
    case "NUMBER": {
      return "number";
    }
    case "DATE": {
      return "date";
    }
    case "DATETIME": {
      return "datetime-local";
    }
    default: {
      return "text";
    }
  }
}

export function CreateTicket() {
  const resource = useResource("ticket-types");
  const router = useRouter();
  const [typeId, setTypeId] = useState("");
  const [description, setDescription] = useState("");
  const [failure, setFailure] = useState<string>();
  const [saving, setSaving] = useState(false);
  const parsed =
    resource.current && "value" in resource.current
      ? z.array(ticketType).safeParse(resource.current.value.data)
      : undefined;
  const types = parsed?.success ? parsed.data.filter((type) => type.status === "ACTIVE" && type.currentTemplate) : [];
  const selected = types.find((type) => type.id === typeId);
  const fields = selected?.currentTemplate?.fields ?? [];
  const descriptionField = fields.find((field) => isMarkdownDescription(field));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected?.currentTemplate || saving) {
      return;
    }
    if (descriptionField?.required && !description.trim()) {
      setFailure(descriptionField.label + " is required.");
      return;
    }
    const form = new FormData(event.currentTarget);
    const customFields = Object.fromEntries(
      fields.flatMap((field) => {
        const value = form.get("field:" + field.key);
        if (typeof value !== "string" || value === "") {
          return [];
        }
        return [[field.key, fieldValue(field.dataType, value)]];
      }),
    );
    setSaving(true);
    setFailure(undefined);
    try {
      await requestWorkspace("tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticketTypeId: selected.id,
          expectedTemplateVersionId: selected.currentTemplate.id,
          title: form.get("title"),
          status: form.get("status"),
          customFields,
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
        {resource.current && types.length === 0 && (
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
              <FormInput id="work-title" name="title" required />
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="min-w-0 space-y-2">
                <Label htmlFor="ticket-type">Ticket type</Label>
                <Select
                  items={types.map((type) => ({ value: type.id, label: type.name }))}
                  value={typeId}
                  name="ticketTypeId"
                  required
                  onValueChange={(value) => {
                    setTypeId(value ?? "");
                    setDescription("");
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
                <FormInput id="work-status" name="status" required />
              </div>
              {fields
                .filter((field) => !isMarkdownDescription(field))
                .map((field) => (
                  <div key={selected?.id + ":" + field.key} className="min-w-0 space-y-2">
                    <Label htmlFor={"field:" + field.key}>{field.label}</Label>
                    {field.dataType === "BOOLEAN" ? (
                      <FormNativeSelect id={"field:" + field.key} name={"field:" + field.key} required={field.required}>
                        <option value="">Choose a value</option>
                        <option value="true">Yes</option>
                        <option value="false">No</option>
                      </FormNativeSelect>
                    ) : (
                      <FormInput
                        id={"field:" + field.key}
                        name={"field:" + field.key}
                        type={fieldInputType(field.dataType)}
                        step={field.dataType === "NUMBER" ? "any" : undefined}
                        required={field.required}
                      />
                    )}
                  </div>
                ))}
            </div>
            {descriptionField && (
              <div className="space-y-2">
                <p className="text-sm font-medium">
                  {descriptionField.label}
                  {descriptionField.required ? " *" : ""}
                </p>
                <input type="hidden" name={"field:" + descriptionField.key} value={description} />
                <MarkdownEditor
                  key={typeId}
                  label={descriptionField.label}
                  value={description}
                  onChange={setDescription}
                />
              </div>
            )}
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

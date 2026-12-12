"use client";

import {
  Alert,
  AlertDescription,
  AlertTitle,
  ColorPicker,
  FormButton,
  FormSelectTrigger,
  isAppearanceColor,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@taskmigo/ui";
import { useState, type FormEvent } from "react";
import { requestWorkspace, ticketType, type TicketType } from "./api";
import {
  defaultTicketTypeAppearance,
  isTicketTypeIcon,
  resolveTicketTypeAppearance,
  TicketTypeBadge,
  ticketTypeIconOptions,
} from "./ticket-type-appearance";
import { useResource } from "./use-resource";

function AppearanceForm({ type, endpoint }: { type: TicketType; endpoint: string }) {
  const [saved, setSaved] = useState(() => resolveTicketTypeAppearance(type));
  const [color, setColor] = useState(saved.color);
  const [icon, setIcon] = useState(saved.icon);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string>();
  const [confirmed, setConfirmed] = useState(false);
  const valid = isAppearanceColor(color);
  const changed = color !== saved.color || icon !== saved.icon;

  function clearFeedback() {
    setFailure(undefined);
    setConfirmed(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid || !changed || saving) {
      return;
    }
    setSaving(true);
    clearFeedback();
    try {
      const response = await requestWorkspace(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(color === saved.color ? {} : { color }),
          ...(icon === saved.icon ? {} : { icon }),
        }),
      });
      const updated = ticketType.parse(response.data);
      if (!isAppearanceColor(updated.color ?? undefined) || !isTicketTypeIcon(updated.icon)) {
        throw new Error("The server returned unexpected appearance metadata.");
      }
      const appearance = resolveTicketTypeAppearance(updated);
      setSaved(appearance);
      setColor(appearance.color);
      setIcon(appearance.icon);
      setConfirmed(true);
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "Unable to save appearance.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="space-y-4 rounded-lg border p-4" onSubmit={submit}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Appearance</h2>
        <TicketTypeBadge type={{ name: type.name, color, icon }} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-2">
          <Label htmlFor="appearance-color">Color</Label>
          <ColorPicker
            id="appearance-color"
            value={color}
            disabled={saving}
            preview={<TicketTypeBadge type={{ name: type.name, color, icon }} />}
            onChange={(value) => {
              setColor(value);
              clearFeedback();
            }}
          />
          {!valid && <p className="text-xs text-destructive">Choose a valid HEX color.</p>}
        </div>
        <div className="min-w-0 space-y-2">
          <Label htmlFor="appearance-icon">Icon</Label>
          <Select
            items={ticketTypeIconOptions}
            value={icon}
            disabled={saving}
            onValueChange={(value) => {
              if (value && isTicketTypeIcon(value)) {
                setIcon(value);
                clearFeedback();
              }
            }}
          >
            <FormSelectTrigger id="appearance-icon">
              <SelectValue />
            </FormSelectTrigger>
            <SelectContent>
              {ticketTypeIconOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <FormButton type="submit" disabled={!valid || !changed || saving}>
          {saving ? "Saving…" : "Save appearance"}
        </FormButton>
        <FormButton
          type="button"
          variant="outline"
          disabled={
            saving || (color === defaultTicketTypeAppearance.color && icon === defaultTicketTypeAppearance.icon)
          }
          onClick={() => {
            setColor(defaultTicketTypeAppearance.color);
            setIcon(defaultTicketTypeAppearance.icon);
            clearFeedback();
          }}
        >
          Reset appearance
        </FormButton>
      </div>
      {confirmed && (
        <p role="status" className="text-sm">
          Appearance saved.
        </p>
      )}
      {failure && (
        <Alert variant="destructive">
          <AlertTitle>Unable to save appearance</AlertTitle>
          <AlertDescription>{failure}</AlertDescription>
        </Alert>
      )}
    </form>
  );
}

export function TicketTypeAppearanceEditor({ id }: { id: string }) {
  const endpoint = "ticket-types/" + encodeURIComponent(id);
  const resource = useResource(endpoint);
  const data =
    resource.current && "value" in resource.current ? ticketType.safeParse(resource.current.value.data) : undefined;
  if (!resource.current) {
    return <p role="status">Loading ticket type…</p>;
  }
  if (!data?.success) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Unable to load ticket type</AlertTitle>
        <AlertDescription>
          <FormButton variant="outline" onClick={resource.retry}>
            Try again
          </FormButton>
        </AlertDescription>
      </Alert>
    );
  }
  return <AppearanceForm key={data.data.id} type={data.data} endpoint={endpoint} />;
}

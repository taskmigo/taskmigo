"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { ChevronRight, Plus, X } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Badge } from "@taskmigo/ui/Badge";
import { Button } from "@taskmigo/ui/Button";
import { FormInput, FormSelectTrigger } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@taskmigo/ui/Sheet";
import { Switch } from "@taskmigo/ui/Switch";
import { useTicketFields } from "#/features/ticketing/ticket-fields/ticket-field-queries.ts";
import { draftFromRegistry, fieldError, type TemplateDraftField } from "./ticket-template-management-model";

type Registry = ReturnType<typeof useTicketFields>;

function FieldRules({
  field,
  disabled,
  onChange,
}: {
  field: TemplateDraftField;
  disabled: boolean;
  onChange: (field: TemplateDraftField) => void;
}) {
  const id = useId();
  const error = fieldError(field);

  const boundsInvalid =
    error === "Enter valid bounds for this field type." || error === "Minimum cannot exceed maximum.";

  const optionsInvalid = error === "Enter nonblank enum options." || error === "Enum options must be unique.";
  const hasBounds = ["STRING", "NUMBER", "DATE", "DATETIME"].includes(field.dataType);
  const boundType = field.dataType === "DATE" ? "date" : "text";
  const boundHint = field.dataType === "DATETIME" ? "ISO instant, e.g. 2026-12-14T12:00:00Z" : undefined;

  return (
    <div className="space-y-3">
      <div className="grid gap-3">
        <div className="min-w-0 space-y-2">
          <Label htmlFor={id + "-label"}>Field label</Label>
          <FormInput
            id={id + "-label"}
            aria-invalid={!field.label.trim()}
            aria-describedby={error ? id + "-error" : undefined}
            value={field.label}
            disabled={disabled}
            onChange={(event) => onChange({ ...field, label: event.target.value })}
          />
        </div>
        <div className="flex min-w-0 items-center justify-between gap-2 rounded-md border p-3">
          <div className="space-y-1">
            <Label id={id + "-required"}>Required</Label>
            <p className="text-xs text-muted-foreground">Require a value in this version.</p>
          </div>
          <Switch
            aria-labelledby={id + "-required"}
            checked={field.required}
            disabled={disabled}
            onCheckedChange={(required) => onChange({ ...field, required })}
          />
        </div>
        {hasBounds && (
          <>
            <div className="min-w-0 space-y-2">
              <Label htmlFor={id + "-min"}>{field.dataType === "STRING" ? "Minimum length" : "Minimum"}</Label>
              <FormInput
                id={id + "-min"}
                aria-invalid={boundsInvalid}
                aria-describedby={error ? id + "-error" : undefined}
                type={boundType}
                placeholder={boundHint}
                value={field.minimum}
                disabled={disabled}
                onChange={(event) => onChange({ ...field, minimum: event.target.value })}
              />
            </div>
            <div className="min-w-0 space-y-2">
              <Label htmlFor={id + "-max"}>{field.dataType === "STRING" ? "Maximum length" : "Maximum"}</Label>
              <FormInput
                id={id + "-max"}
                aria-invalid={boundsInvalid}
                aria-describedby={error ? id + "-error" : undefined}
                type={boundType}
                placeholder={boundHint}
                value={field.maximum}
                disabled={disabled}
                onChange={(event) => onChange({ ...field, maximum: event.target.value })}
              />
            </div>
          </>
        )}
      </div>
      {field.dataType === "ENUM" && (
        <div className="space-y-2">
          <p className="text-sm font-medium">Allowed options</p>
          {field.options.length === 0 && (
            <p className="text-sm text-muted-foreground">Without options, no value can be accepted.</p>
          )}
          {field.options.map((option, index) => (
            <div key={option.id} className="flex flex-wrap items-end gap-2">
              <div className="min-w-0 flex-1 space-y-2">
                <Label htmlFor={id + "-option-" + option.id}>Option {index + 1}</Label>
                <FormInput
                  id={id + "-option-" + option.id}
                  aria-invalid={optionsInvalid}
                  aria-describedby={error ? id + "-error" : undefined}
                  value={option.value}
                  disabled={disabled}
                  onChange={(event) =>
                    onChange({
                      ...field,
                      options: field.options.map((previous) =>
                        previous.id === option.id ? { ...previous, value: event.target.value } : previous,
                      ),
                    })
                  }
                />
              </div>
              <Button
                type="button"
                variant="outline"
                disabled={disabled}
                onClick={() =>
                  onChange({ ...field, options: field.options.filter((previous) => previous.id !== option.id) })
                }
              >
                Remove option {index + 1}
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            onClick={() => onChange({ ...field, options: [...field.options, { id: crypto.randomUUID(), value: "" }] })}
          >
            Add option
          </Button>
        </div>
      )}
      {error && (
        <p id={id + "-error"} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

const inspectorMedia = "(min-width: 1024px)";

function subscribeInspector(callback: () => void) {
  const media = globalThis.matchMedia(inspectorMedia);
  media.addEventListener("change", callback);

  return () => media.removeEventListener("change", callback);
}

function wideInspector() {
  return globalThis.matchMedia(inspectorMedia).matches;
}

function serverInspector() {
  return false;
}

/** Configure membership and a single selected field without losing changes when the inspector closes. */
export function TicketTemplateEditor({
  fields,
  registry,
  disabled,
  onChange,
}: {
  fields: TemplateDraftField[];
  registry: Registry;
  disabled: boolean;
  onChange: (fields: TemplateDraftField[]) => void;
}) {
  const [fieldId, setFieldId] = useState("");
  const [filter, setFilter] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);
  const wide = useSyncExternalStore(subscribeInspector, wideInspector, serverInspector);
  const pickerId = useId();
  const registered = registry.data?.data ?? [];
  const selected = fields.find((field) => field.fieldId === selectedId) ?? fields[0];
  const search = filter.trim().toLowerCase();

  const available = registered.filter(
    (field) => field.status === "ACTIVE" && !fields.some((member) => member.fieldId === field.id),
  );

  const matching = available.filter((field) => (field.label + " " + field.key).toLowerCase().includes(search));
  const options = matching.map((field) => ({ value: field.id, label: field.label + " (" + field.key + ")" }));
  const candidate = matching.find((field) => field.id === fieldId);

  function update(updated: TemplateDraftField) {
    onChange(fields.map((field) => (field.fieldId === updated.fieldId ? updated : field)));
  }

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="min-w-0 space-y-3" aria-label="Template fields">
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-medium">Template fields</h4>
          <Badge variant="secondary">{fields.length}</Badge>
        </div>
        {registry.isPending && <p role="status">Loading ticket fields…</p>}
        {registry.isError && (
          <Alert variant="destructive">
            <AlertTitle>Unable to load ticket fields</AlertTitle>
            <AlertDescription>
              <Button type="button" variant="outline" disabled={disabled} onClick={() => void registry.refetch()}>
                Try again
              </Button>
            </AlertDescription>
          </Alert>
        )}
        {registry.isSuccess && (
          <div className="space-y-2 rounded-lg border p-3">
            <Label htmlFor={pickerId + "-search"}>Find registered field</Label>
            <FormInput
              id={pickerId + "-search"}
              placeholder="Search by label or key"
              value={filter}
              disabled={disabled || available.length === 0}
              onChange={(event) => {
                setFilter(event.target.value);
                setFieldId("");
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                }
              }}
            />
            <Label htmlFor={pickerId}>Ticket field</Label>
            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-0 flex-1">
                <Select
                  items={options}
                  value={fieldId}
                  disabled={disabled || matching.length === 0}
                  onValueChange={(value) => setFieldId(value ?? "")}
                >
                  <FormSelectTrigger id={pickerId}>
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
                disabled={!candidate || disabled}
                onClick={() => {
                  if (candidate) {
                    onChange([...fields, draftFromRegistry(candidate)]);
                    setSelectedId(candidate.id);
                    setFieldId("");
                    setFilter("");
                  }
                }}
              >
                <Plus />
                Add field
              </Button>
            </div>
            {available.length === 0 && (
              <p className="text-xs text-muted-foreground">No more active fields available.</p>
            )}
            {available.length > 0 && matching.length === 0 && (
              <p role="status" className="text-xs text-muted-foreground">
                No matching fields.
              </p>
            )}
          </div>
        )}
        {fields.length === 0 && (
          <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
            An empty Template will be created.
          </p>
        )}
        <ul className="max-h-[32rem] space-y-2 overflow-y-auto">
          {fields.map((field) => {
            const unavailable =
              registry.isSuccess && !registered.some((item) => item.id === field.fieldId && item.status === "ACTIVE");

            const error = fieldError(field);

            return (
              <li key={field.fieldId} className="min-w-0 rounded-lg border p-2">
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    aria-label={"Edit " + (field.label || field.key)}
                    aria-pressed={selected?.fieldId === field.fieldId}
                    disabled={disabled}
                    className="h-auto min-h-12 min-w-0 flex-1 justify-start whitespace-normal px-2 py-2 text-left aria-pressed:bg-muted"
                    onClick={() => {
                      setSelectedId(field.fieldId);
                      if (!wide) {
                        setSheetOpen(true);
                      }
                    }}
                  >
                    <span className="min-w-0 flex-1 space-y-1">
                      <span className="block break-words font-medium">{field.label || field.key}</span>
                      <span className="block break-all text-xs text-muted-foreground">
                        {field.key} · {field.dataType}
                      </span>
                    </span>
                    {field.required && <Badge variant="secondary">Required</Badge>}
                    <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    iconOnly
                    aria-label={"Remove " + (field.label || field.key)}
                    disabled={disabled}
                    onClick={() => onChange(fields.filter((item) => item.fieldId !== field.fieldId))}
                  >
                    <X aria-hidden="true" />
                  </Button>
                </div>
                {unavailable && (
                  <p role="alert" className="px-2 text-xs text-destructive">
                    <Badge variant="secondary">Unavailable</Badge> Remove before activation.
                  </p>
                )}
                {error && <p className="px-2 text-xs text-destructive">{error}</p>}
              </li>
            );
          })}
        </ul>
      </section>
      {wide ? (
        <section className="min-w-0 space-y-3 self-start rounded-lg border p-4" aria-label="Field properties">
          <h4 className="font-medium">Field properties</h4>
          {selected ? (
            <>
              <p className="break-all text-sm text-muted-foreground">
                {selected.key} · {selected.dataType}
              </p>
              <FieldRules key={selected.fieldId} field={selected} disabled={disabled} onChange={update} />
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Select or add a field to configure its rules.</p>
          )}
        </section>
      ) : (
        <Sheet open={sheetOpen && !!selected && !disabled} onOpenChange={setSheetOpen}>
          <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto rounded-t-xl">
            <SheetHeader>
              <SheetTitle>Field properties</SheetTitle>
              <SheetDescription className="break-all">
                {selected?.key} · {selected?.dataType}
              </SheetDescription>
            </SheetHeader>
            {selected && (
              <div className="space-y-4 px-4 pb-4">
                <FieldRules key={selected.fieldId} field={selected} disabled={disabled} onChange={update} />
                <Button type="button" className="w-full" onClick={() => setSheetOpen(false)}>
                  Done
                </Button>
              </div>
            )}
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}

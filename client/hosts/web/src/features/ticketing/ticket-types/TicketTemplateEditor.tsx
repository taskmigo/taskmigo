"use client";

import { useTranslations } from "next-intl";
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
  const t = useTranslations("ticketTypes.editor");
  const id = useId();
  const reason = fieldError(field);
  const error = reason && t(`errors.${reason}`);

  const boundsInvalid = reason === "bounds" || reason === "order";

  const optionsInvalid = reason === "optionsBlank" || reason === "optionsUnique";
  const hasBounds = ["STRING", "NUMBER", "DATE", "DATETIME"].includes(field.dataType);
  const boundType = field.dataType === "DATE" ? "date" : "text";
  const boundHint = field.dataType === "DATETIME" ? t("isoHint") : undefined;

  return (
    <div className="space-y-3">
      <div className="grid gap-3">
        <div className="min-w-0 space-y-2">
          <Label htmlFor={id + "-label"}>{t("fieldLabel")}</Label>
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
            <Label id={id + "-required"}>{t("required")}</Label>
            <p className="text-xs text-muted-foreground">{t("requiredHelp")}</p>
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
              <Label htmlFor={id + "-min"}>{field.dataType === "STRING" ? t("minimumLength") : t("minimum")}</Label>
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
              <Label htmlFor={id + "-max"}>{field.dataType === "STRING" ? t("maximumLength") : t("maximum")}</Label>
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
          <p className="text-sm font-medium">{t("allowedOptions")}</p>
          {field.options.length === 0 && <p className="text-sm text-muted-foreground">{t("noOptions")}</p>}
          {field.options.map((option, index) => (
            <div key={option.id} className="flex flex-wrap items-end gap-2">
              <div className="min-w-0 flex-1 space-y-2">
                <Label htmlFor={id + "-option-" + option.id}>{t("option", { number: index + 1 })}</Label>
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
                {t("removeOption", { number: index + 1 })}
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            onClick={() => onChange({ ...field, options: [...field.options, { id: crypto.randomUUID(), value: "" }] })}
          >
            {t("addOption")}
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
  const t = useTranslations("ticketTypes.editor");
  const types = useTranslations("ticketFields.dataTypes");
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
      <section className="min-w-0 space-y-3" aria-label={t("templateFields")}>
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-medium">{t("templateFields")}</h4>
          <Badge variant="secondary">{fields.length}</Badge>
        </div>
        {registry.isPending && <p role="status">{t("loadingFields")}</p>}
        {registry.isError && (
          <Alert variant="destructive">
            <AlertTitle>{t("loadFieldsFailed")}</AlertTitle>
            <AlertDescription>
              <Button type="button" variant="outline" disabled={disabled} onClick={() => void registry.refetch()}>
                {t("retry")}
              </Button>
            </AlertDescription>
          </Alert>
        )}
        {registry.isSuccess && (
          <div className="space-y-2 rounded-lg border p-3">
            <Label htmlFor={pickerId + "-search"}>{t("findField")}</Label>
            <FormInput
              id={pickerId + "-search"}
              placeholder={t("searchPlaceholder")}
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
            <Label htmlFor={pickerId}>{t("ticketField")}</Label>
            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-0 flex-1">
                <Select
                  items={options}
                  value={fieldId}
                  disabled={disabled || matching.length === 0}
                  onValueChange={(value) => setFieldId(value ?? "")}
                >
                  <FormSelectTrigger id={pickerId}>
                    <SelectValue placeholder={t("chooseField")} />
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
                {t("addField")}
              </Button>
            </div>
            {available.length === 0 && <p className="text-xs text-muted-foreground">{t("noMoreFields")}</p>}
            {available.length > 0 && matching.length === 0 && (
              <p role="status" className="text-xs text-muted-foreground">
                {t("noMatchingFields")}
              </p>
            )}
          </div>
        )}
        {fields.length === 0 && (
          <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{t("emptyTemplate")}</p>
        )}
        <ul className="max-h-[32rem] space-y-2 overflow-y-auto">
          {fields.map((field) => {
            const unavailable =
              registry.isSuccess && !registered.some((item) => item.id === field.fieldId && item.status === "ACTIVE");

            const reason = fieldError(field);
            const error = reason && t(`errors.${reason}`);

            return (
              <li key={field.fieldId} className="min-w-0 rounded-lg border p-2">
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    aria-label={t("edit", { name: field.label || field.key })}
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
                        {field.key} · {types(field.dataType)}
                      </span>
                    </span>
                    {field.required && <Badge variant="secondary">{t("required")}</Badge>}
                    <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    iconOnly
                    aria-label={t("remove", { name: field.label || field.key })}
                    disabled={disabled}
                    onClick={() => onChange(fields.filter((item) => item.fieldId !== field.fieldId))}
                  >
                    <X aria-hidden="true" />
                  </Button>
                </div>
                {unavailable && (
                  <p role="alert" className="px-2 text-xs text-destructive">
                    <Badge variant="secondary">{t("unavailable")}</Badge> {t("removeBeforeActivation")}
                  </p>
                )}
                {error && <p className="px-2 text-xs text-destructive">{error}</p>}
              </li>
            );
          })}
        </ul>
      </section>
      {wide ? (
        <section className="min-w-0 space-y-3 self-start rounded-lg border p-4" aria-label={t("fieldProperties")}>
          <h4 className="font-medium">{t("fieldProperties")}</h4>
          {selected ? (
            <>
              <p className="break-all text-sm text-muted-foreground">
                {selected.key} · {types(selected.dataType)}
              </p>
              <FieldRules key={selected.fieldId} field={selected} disabled={disabled} onChange={update} />
            </>
          ) : (
            <p className="text-sm text-muted-foreground">{t("selectField")}</p>
          )}
        </section>
      ) : (
        <Sheet open={sheetOpen && !!selected && !disabled} onOpenChange={setSheetOpen}>
          <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto rounded-t-xl">
            <SheetHeader>
              <SheetTitle>{t("fieldProperties")}</SheetTitle>
              <SheetDescription className="break-all">
                {selected?.key} · {selected ? types(selected.dataType) : ""}
              </SheetDescription>
            </SheetHeader>
            {selected && (
              <div className="space-y-4 px-4 pb-4">
                <FieldRules key={selected.fieldId} field={selected} disabled={disabled} onChange={update} />
                <Button type="button" className="w-full" onClick={() => setSheetOpen(false)}>
                  {t("done")}
                </Button>
              </div>
            )}
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}

"use client";

import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Badge } from "@taskmigo/ui/Badge";
import { Button } from "@taskmigo/ui/Button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@taskmigo/ui/Sheet";
import { Minus, Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { DataTypeIcon } from "#/features/ticketing/ticket-fields/DataTypeIcon.tsx";
import type { useTicketFields } from "#/features/ticketing/ticket-fields/ticket-field-queries.ts";
import { useMediaQuery } from "#/internal/shared/use-media-query.ts";
import { useLabel } from "../labels/use-label";
import { panel, panelGrid } from "../panel";
import { AddTemplateFields } from "./AddTemplateFields";
import { TemplateFieldRules } from "./TemplateFieldRules";
import {
  draftFromRegistry,
  fieldError,
  publishedOptions,
  templateChanges,
  type TemplateDraftField,
} from "./ticket-template-management-model";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";

type Registry = ReturnType<typeof useTicketFields>;

/** Configure membership and a single selected field without losing changes when the inspector closes. */
export function TicketTemplateEditor({
  fields,
  base,
  registry,
  disabled,
  onChange,
}: {
  fields: TemplateDraftField[];
  /** The version this draft is compared with; a first Template has none. */
  base?: readonly TemplateDraftField[];
  registry: Registry;
  disabled: boolean;
  onChange: (fields: TemplateDraftField[]) => void;
}) {
  const t = useTranslations("ticketTypes.editor");
  const types = useTranslations("ticketFields.dataTypes");
  const [selectedId, setSelectedId] = useState<string>();
  const [adding, setAdding] = useState(false);
  const wide = useMediaQuery("(min-width: 64rem)");
  const addButton = useRef<HTMLButtonElement>(null);
  const errorText = useErrorText();
  const label = useLabel();
  const registered = registry.data?.data ?? [];
  const selected = fields.find((field) => field.fieldId === selectedId);
  const members = new Set(fields.map((field) => field.fieldId));
  const available = registered.filter((field) => field.status === "ACTIVE" && !members.has(field.id));

  function remove(field: TemplateDraftField) {
    setSelectedId(undefined);
    onChange(fields.filter((item) => item.fieldId !== field.fieldId));
    // The control that had focus is gone; continue from the list's own action.
    requestAnimationFrame(() => addButton.current?.focus());
  }

  const rules = selected && (
    <TemplateFieldRules
      key={selected.fieldId}
      field={selected}
      published={publishedOptions(registered, selected.fieldId)}
      disabled={disabled}
      onChange={(updated) => onChange(fields.map((field) => (field.fieldId === updated.fieldId ? updated : field)))}
    />
  );

  const removeButton = selected && (
    <Button variant="destructive-outline" disabled={disabled} onClick={() => remove(selected)}>
      <Minus aria-hidden="true" />
      {t("removeField")}
    </Button>
  );

  const subject = selected && [selected.key, types(selected.dataType)].join(" · ");

  return (
    <div className={panelGrid}>
      <section className={`space-y-3 ${panel}`} aria-label={t("templateFields")}>
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-semibold">
            {t("templateFields")} <span className="font-normal text-muted-foreground">{fields.length}</span>
          </h4>
          <Button
            ref={addButton}
            variant="outline"
            disabled={disabled || !registry.isSuccess}
            onClick={() => setAdding(true)}
          >
            <Plus aria-hidden="true" />
            {t("addField")}
          </Button>
        </div>
        {registry.isPending && <p role="status">{t("loadingFields")}</p>}
        {registry.isError && (
          <Alert variant="destructive">
            <AlertTitle>{errorText(registry.error, t("loadFieldsFailed"))}</AlertTitle>
            <AlertDescription>
              <Button variant="outline" disabled={disabled} onClick={() => void registry.refetch()}>
                {t("retry")}
              </Button>
            </AlertDescription>
          </Alert>
        )}
        {fields.length === 0 ? (
          <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{t("emptyTemplate")}</p>
        ) : (
          <MemberList
            fields={fields}
            base={base}
            registry={registry}
            selectedId={selected?.fieldId}
            disabled={disabled}
            onSelect={setSelectedId}
          />
        )}
        {fields.length > 0 && <p className="text-xs text-muted-foreground">{t("selectField")}</p>}
      </section>
      {wide && selected && (
        <section className={`space-y-4 ${panel}`} aria-labelledby="template-field-properties">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 space-y-0.5">
              <h4 id="template-field-properties" className="font-semibold">
                {t("fieldProperties")}
              </h4>
              <p className="text-xs break-all text-muted-foreground">{subject}</p>
            </div>
            <Button variant="ghost" iconOnly aria-label={t("close")} onClick={() => setSelectedId(undefined)}>
              <X aria-hidden="true" />
            </Button>
          </div>
          {rules}
          <div className="flex justify-end">{removeButton}</div>
        </section>
      )}
      {!wide && (
        <Sheet
          open={!!selected && !disabled}
          onOpenChange={(open) => {
            if (!open) {
              setSelectedId(undefined);
            }
          }}
        >
          <SheetContent side="bottom" className="max-h-[90dvh] gap-0 rounded-t-xl">
            <SheetHeader className="border-b pr-14">
              <SheetTitle>{t("fieldProperties")}</SheetTitle>
              <SheetDescription className="break-all">{subject}</SheetDescription>
            </SheetHeader>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">{rules}</div>
            <SheetFooter className="mt-0 flex-row border-t [&>*]:flex-1">
              {removeButton}
              <Button onClick={() => setSelectedId(undefined)}>{t("done")}</Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      )}
      <AddTemplateFields
        open={adding}
        onOpenChange={setAdding}
        available={available}
        onAdd={(added) => {
          onChange([...fields, ...added.map((field) => draftFromRegistry(field))]);
          if (wide) {
            setSelectedId(added[0]?.id);
          }
        }}
      />
      <span className="sr-only" role="status">
        {selected && wide ? t("editing", { name: label(selected.labels) }) : ""}
      </span>
    </div>
  );
}

function MemberList({
  fields,
  base,
  registry,
  selectedId,
  disabled,
  onSelect,
}: {
  fields: TemplateDraftField[];
  base: readonly TemplateDraftField[] | undefined;
  registry: Registry;
  selectedId: string | undefined;
  disabled: boolean;
  onSelect: (fieldId: string) => void;
}) {
  const t = useTranslations("ticketTypes.editor");
  const types = useTranslations("ticketFields.dataTypes");
  const label = useLabel();
  const registered = registry.data?.data ?? [];
  const changes = base && templateChanges(base, fields);
  const added = new Set(changes?.added);
  const modified = new Set(changes?.changed);

  return (
    <ul className="overflow-hidden rounded-lg border">
      {fields.map((field) => {
        const unavailable =
          registry.isSuccess && !registered.some((item) => item.id === field.fieldId && item.status === "ACTIVE");

        const reason = fieldError(field, publishedOptions(registered, field.fieldId));
        const name = label(field.labels).trim() || field.key;
        const requirement = field.required ? t("required") : t("optional");

        return (
          <li key={field.fieldId} className="border-b last:border-b-0">
            <button
              type="button"
              aria-label={t("edit", { name })}
              aria-pressed={selectedId === field.fieldId}
              disabled={disabled}
              onClick={() => onSelect(field.fieldId)}
              className="relative flex min-h-14 w-full items-center gap-3 px-3 py-2.5 text-left outline-none before:absolute before:inset-y-0 before:left-0 before:w-0.75 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:opacity-60 aria-pressed:bg-accent aria-pressed:before:bg-primary"
            >
              <span className="hidden sm:inline-flex">
                <DataTypeIcon dataType={field.dataType} />
              </span>
              <span className="min-w-0 flex-1 space-y-0.5">
                <span className="block text-sm font-medium break-words">{name}</span>
                <span className="block text-xs break-words text-muted-foreground">
                  {field.key} · {types(field.dataType)}
                  <span className="sm:hidden"> · {requirement}</span>
                </span>
                {unavailable && (
                  <span role="alert" className="block text-xs text-destructive">
                    {t("unavailable")} {t("removeBeforeActivation")}
                  </span>
                )}
                {reason && <span className="block text-xs text-destructive">{t(`errors.${reason}`)}</span>}
              </span>
              <span className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                {added.has(field) && <Badge variant="success">{t("added")}</Badge>}
                {modified.has(field) && <Badge variant="accent">{t("modified")}</Badge>}
                <Badge variant="outline" className="hidden sm:inline-flex">
                  {requirement}
                </Badge>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

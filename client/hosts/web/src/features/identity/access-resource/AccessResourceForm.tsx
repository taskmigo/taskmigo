"use client";

import { useForm, useSelector } from "@tanstack/react-form";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { FormInput, formLinkVariants, LockedInput } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Textarea } from "@taskmigo/ui/Textarea";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useWarnBeforeLeaving } from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";
import { AccessList, type InheritedEntry } from "../AccessList.tsx";
import { AssignmentPicker, type AssignmentKind } from "../AssignmentPicker.tsx";
import { PersonSection } from "../PersonSection.tsx";
import { updateBody, valuesComplete, type AccessResourceValues } from "./access-resource-form.ts";
import { accessKinds, accessResources, type AccessResourceKind } from "./access-resource.ts";
import { AccessResourceIcon } from "./AccessResourceParts.tsx";
import { useAssignmentLabels } from "./use-assignment-labels.ts";

const nameLength = 200;
const descriptionLength = 1000;

/** Whether saving would send anything. */
export function hasChanges(original: AccessResourceValues, values: AccessResourceValues) {
  return Object.values(updateBody(original, values)).some((part) => Object.keys(part).length > 0);
}

/** The profile and assignments of a Group or Role, for adding one and for editing one. */
export function AccessResourceForm({
  kind,
  original,
  editing,
  title,
  subtitle,
  submitLabel,
  cancelHref,
  pending,
  failure,
  onChange,
  onSubmit,
}: {
  kind: AccessResourceKind;
  original: AccessResourceValues;
  /** Set for an existing one: its code is fixed and its inherited entries show what removals would lose. */
  editing?: { id: string; inherited: Record<AssignmentKind, readonly InheritedEntry[]> };
  title: string;
  subtitle: ReactNode;
  submitLabel: string;
  cancelHref: string;
  pending: boolean;
  failure?: { title: string; description?: string | undefined } | undefined;
  onChange?: () => void;
  onSubmit: (values: AccessResourceValues) => void;
}) {
  const t = useTranslations("accessResources");
  const labels = useAssignmentLabels(kind);
  const [picking, setPicking] = useState<AssignmentKind>();
  const [picked, setPicked] = useState<AssignmentKind>(accessResources[kind].assignments[0]);

  const form = useForm({
    defaultValues: original,
    validators: { onChange: ({ value }) => (valuesComplete(value) ? undefined : t("requiredMissing")) },
    onSubmit: ({ value }) => onSubmit(value),
  });

  const values = useSelector(form.store, (state) => state.values);
  const retained = editing && new Set([...values.groups, ...values.roles].map((item) => item.id));
  useWarnBeforeLeaving(() => hasChanges(original, form.state.values));

  function change<K extends keyof AccessResourceValues>(name: K, value: AccessResourceValues[K]) {
    onChange?.();
    form.setFieldValue(name, value as never);
  }

  return (
    <section aria-label={title} className="min-w-0 space-y-6">
      {/* react-doctor-disable-next-line react-doctor/no-prevent-default */}
      <form
        className="space-y-6"
        onSubmit={(event) => {
          // TanStack Form owns submission; the browser must not also submit the form.
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <header className="flex flex-wrap items-center gap-4 sm:gap-5">
          <AccessResourceIcon kind={kind} large />
          <div className="min-w-48 flex-1">
            <h1 className="text-3xl font-bold tracking-tight break-words">{title}</h1>
            <div className="mt-1 text-sm break-words text-muted-foreground">{subtitle}</div>
          </div>
          <div className="flex w-full gap-2 sm:w-auto">
            <Link
              href={cancelHref}
              data-discards-changes
              className={formLinkVariants("outline") + " flex-1 sm:flex-none"}
            >
              {t("cancel")}
            </Link>
            <form.Subscribe selector={(state) => state.canSubmit}>
              {(canSubmit) => (
                <Button type="submit" className="flex-1 sm:flex-none" disabled={!canSubmit || pending}>
                  {submitLabel}
                </Button>
              )}
            </form.Subscribe>
          </div>
        </header>
        {failure && (
          <Alert variant="destructive">
            <AlertTitle>{failure.title}</AlertTitle>
            {failure.description && <AlertDescription>{failure.description}</AlertDescription>}
          </Alert>
        )}
        <PersonSection id="resource-details" title={t("details")}>
          <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="resource-name">
                {t("name")}
                <span className="text-destructive"> *</span>
              </Label>
              <FormInput
                id="resource-name"
                value={values.displayName}
                required
                maxLength={nameLength}
                disabled={pending}
                autoComplete="off"
                onChange={(event) => change("displayName", event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="resource-code">
                {t("code")}
                {!editing && <span className="text-destructive"> *</span>}
              </Label>
              {editing ? (
                <LockedInput id="resource-code" className="font-mono" value={values.code} />
              ) : (
                <>
                  <FormInput
                    id="resource-code"
                    className="font-mono"
                    value={values.code}
                    required
                    maxLength={nameLength}
                    disabled={pending}
                    autoComplete="off"
                    aria-describedby="resource-code-note"
                    onChange={(event) => change("code", event.target.value)}
                  />
                  <p id="resource-code-note" className="text-xs text-muted-foreground">
                    {t(`${kind}.codeNote`)}
                  </p>
                </>
              )}
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="resource-description">{t("description")}</Label>
              <Textarea
                id="resource-description"
                value={values.description}
                maxLength={descriptionLength}
                disabled={pending}
                onChange={(event) => change("description", event.target.value)}
              />
            </div>
          </div>
        </PersonSection>
        <PersonSection id="resource-access" title={t("access")}>
          {editing && <p className="mb-4 text-sm text-muted-foreground">{t(`${kind}.accessNote`)}</p>}
          <AccessList
            searchLabel={t(`${kind}.search`)}
            retained={retained}
            sides={accessResources[kind].assignments.map((assignment) => ({
              kind: accessKinds[assignment],
              label: labels(assignment).name,
              assigned: values[assignment],
              inherited: editing?.inherited[assignment] ?? [],
              edit: {
                original: original[assignment],
                addLabel: labels(assignment).add,
                onChange: (next) => change(assignment, next),
                onAdd: () => {
                  setPicked(assignment);
                  setPicking(assignment);
                },
              },
            }))}
          />
        </PersonSection>
      </form>
      <AssignmentPicker
        kind={picked}
        description={labels(picked).pick}
        excludeId={editing && picked === kind ? editing.id : undefined}
        selected={values[picked]}
        open={picking !== undefined}
        onOpenChange={(open) => {
          if (!open) {
            setPicking(undefined);
          }
        }}
        onDone={(next) => {
          change(picked, next);
          setPicking(undefined);
        }}
      />
    </section>
  );
}

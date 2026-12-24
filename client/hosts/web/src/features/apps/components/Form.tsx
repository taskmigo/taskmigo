"use client";

import { useForm } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSDK } from "@taskmigo/sdk-react";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { formLinkVariants } from "@taskmigo/ui/Form";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { TextField } from "#/features/shared/form/TextField.tsx";
import { Section } from "#/features/shared/Section.tsx";
import { useSessionRecovery } from "#/internal/runtime/session/session-recovery.ts";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";
import { addressOf, type CallAction } from "../definition.ts";
import {
  initialValues,
  isComplete,
  readChoices,
  readInherited,
  submittedInput,
  submittedValues,
  type FormField,
  type FormValue,
  type FormValues,
} from "../form-values.ts";
import type { IconName } from "../icons.ts";
import { callOperation, type AppRecord } from "../operations.ts";
import type { Template } from "../text.ts";
import { RecordHeading } from "./RecordHeading.tsx";
import type { Choice } from "./RelationList.tsx";
import { RelationsField } from "./RelationsField.tsx";
import { ReviewChanges, type ChangeGroup } from "./ReviewChanges.tsx";

interface FormSection {
  title: string;
  description?: string | undefined;
  fields: readonly FormField[];
}

export interface AppFormContent {
  /** The texts are already in the language of the user. */
  title: string;
  description?: string | undefined;
  /** An identifier of the record, shown below the title. */
  subtitle?: string | undefined;
  icon?: IconName | undefined;
  avatar?: string | undefined;
  submitLabel: string;
  submittingLabel: string;
  cancelLabel: string;
  /** The title of every failure. Without it, the reason is the title. */
  failed?: string | undefined;
  /** Shows what will change and asks before it is saved. */
  review?: string | undefined;
  sections: readonly FormSection[];
  /** Prepared texts that name the source of an inherited entry, by the text in the page file. */
  template: (text: string) => Template;
  /** The record that the form edits. Without one, the form creates something. */
  record?: AppRecord | undefined;
  submit: CallAction;
  cancelPath: string;
  pages: Readonly<Record<string, string>>;
}

/** An expired session leads to sign-in instead of showing an error. */
function failedStatus(error: unknown) {
  const status = error instanceof SdkRequestError ? error.status : 0;

  return status === 401 ? undefined : status;
}

function without(items: readonly Choice[], others: readonly Choice[]) {
  const known = new Set(others.map(({ id }) => id));

  return items.filter(({ id }) => !known.has(id));
}

function choicesOf(value: FormValue | undefined, kind: string) {
  return typeof value === "object" ? (value[kind] ?? []) : [];
}

/** What saving changes, for each section and each kind of connected records. */
function changesOf(sections: readonly FormSection[], before: FormValues, now: FormValues): ChangeGroup[] {
  return sections.flatMap(({ title, fields }) => {
    const values = fields.flatMap((field) => {
      const from = before[field.name];
      const to = now[field.name];

      return field.type !== "relations" && typeof from === "string" && typeof to === "string" && from !== to.trim()
        ? [{ label: field.label, from, to: to.trim() }]
        : [];
    });

    const relations = fields.flatMap((field) =>
      field.type === "relations"
        ? field.relations.map(({ name, label }) => {
            const from = choicesOf(before[field.name], name);
            const to = choicesOf(now[field.name], name);

            return { title: label, values: [], removed: without(from, to), added: without(to, from) };
          })
        : [],
    );

    return [{ title, values, removed: [], added: [] }, ...relations];
  });
}

/** Inherited entries whose every source is removed. */
function lostEntries(fields: readonly FormField[], record: AppRecord, now: FormValues) {
  return fields.flatMap((field) => {
    if (field.type !== "relations") {
      return [];
    }
    const kept = new Set(field.relations.flatMap(({ name }) => choicesOf(now[field.name], name)).map(({ id }) => id));

    return field.relations
      .flatMap(({ inherited }) => readInherited(record, inherited))
      .filter(({ via }) => !via.some(({ id }) => kept.has(id)));
  });
}

/** A form that calls one operation, and keeps what was entered when that fails. */
export function AppForm({
  title,
  description,
  subtitle,
  icon,
  avatar,
  submitLabel,
  submittingLabel,
  cancelLabel,
  failed,
  review,
  sections,
  template,
  record,
  submit,
  cancelPath,
  pages,
}: AppFormContent) {
  const router = useRouter();
  const sdk = useSDK();
  const queryClient = useQueryClient();
  const recoverSession = useSessionRecovery();
  const [reviewing, setReviewing] = useState(false);
  const fields = sections.flatMap((section) => section.fields);
  const original = initialValues(fields, record);
  const originalSent = submit.onlyChanged ? submittedValues(fields, original, record) : undefined;

  const mutation = useMutation({
    mutationFn: async (values: FormValues) =>
      callOperation(
        sdk,
        submit.call,
        submittedInput(submit.input, submittedValues(fields, values, record), originalSent),
      ),
    // Lists read again when they are next shown.
    onSuccess: () => queryClient.invalidateQueries({ refetchType: "none" }),
  });

  const leave = (result?: unknown) =>
    submit.onSuccess && router.push(addressOf(submit.onSuccess.navigate, pages, { result }));

  const save = async (values: FormValues) => {
    try {
      const { data } = await mutation.mutateAsync(values);
      leave(data);
    } catch (error) {
      // The mutation keeps the error and the form keeps every entered value.
      setReviewing(false);
      recoverSession(error);
    }
  };

  const form = useForm({
    defaultValues: original,
    validators: {
      onChange: ({ value }) => (isComplete(fields, value, record && original) ? undefined : "incomplete"),
    },
    onSubmit: async ({ value }) => {
      const unchanged =
        originalSent && JSON.stringify(submittedValues(fields, value, record)) === JSON.stringify(originalSent);

      if (unchanged) {
        router.push(cancelPath);
      } else if (review === undefined) {
        await save(value);
      } else {
        mutation.reset();
        setReviewing(true);
      }
    },
  });

  const status = mutation.isError ? failedStatus(mutation.error) : undefined;
  const reason = status === undefined ? undefined : (submit.onError[String(status)] ?? submit.onError["default"]);

  return (
    <section aria-label={title} className="min-w-0">
      {/* react-doctor-disable-next-line react-doctor/no-prevent-default */}
      <form
        className="space-y-6"
        onSubmit={(event) => {
          // TanStack Form owns submission; the browser must not also submit the form.
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <RecordHeading
          title={title}
          avatar={avatar}
          icon={icon}
          actions={
            <form.Subscribe selector={(state) => [state.canSubmit, state.isSubmitting] as const}>
              {([canSubmit, submitting]) => (
                <div className="flex w-full gap-2 sm:w-auto">
                  <Link href={cancelPath} className={formLinkVariants("outline") + " flex-1 sm:flex-none"}>
                    {cancelLabel}
                  </Link>
                  <Button
                    type="submit"
                    className="flex-1 sm:flex-none"
                    disabled={!canSubmit || submitting || mutation.isPending}
                  >
                    {submitting || mutation.isPending ? submittingLabel : submitLabel}
                  </Button>
                </div>
              )}
            </form.Subscribe>
          }
        >
          {description !== undefined && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
          {subtitle !== undefined && (
            <p className="mt-1 font-mono text-sm break-words text-muted-foreground">{subtitle}</p>
          )}
        </RecordHeading>
        {status !== undefined && (
          <Alert variant="destructive">
            <AlertTitle>{failed ?? reason}</AlertTitle>
            {failed !== undefined && reason !== undefined && <AlertDescription>{reason}</AlertDescription>}
          </Alert>
        )}
        {sections.map((section) => (
          <Section key={section.title} title={section.title}>
            {section.description !== undefined && (
              <p className="mb-4 text-sm text-muted-foreground">{section.description}</p>
            )}
            <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
              {section.fields.map((field) => (
                <form.Field key={field.name} name={field.name}>
                  {({ state: { value }, handleChange }) => {
                    if (field.type === "relations") {
                      return (
                        <div className="min-w-0 sm:col-span-2">
                          <RelationsField
                            label={field.label}
                            searchLabel={field.searchLabel}
                            sourceLabels={Object.fromEntries(
                              Object.entries(field.sources).map(([kind, text]) => [kind, template(text)]),
                            )}
                            relations={field.relations.map(({ assigned, inherited, ...relation }) => ({
                              ...relation,
                              original: readChoices(record ?? {}, assigned),
                              inherited: readInherited(record ?? {}, inherited),
                            }))}
                            value={typeof value === "object" ? value : {}}
                            onChange={(next) => {
                              mutation.reset();
                              handleChange(next);
                            }}
                          />
                        </div>
                      );
                    }

                    return (
                      <TextField
                        id={`field-${field.name}`}
                        label={field.label}
                        required={field.required}
                        type={field.type}
                        value={typeof value === "string" ? value : ""}
                        readOnly={field.readOnly}
                        disabled={mutation.isPending}
                        onChange={(next) => {
                          mutation.reset();
                          handleChange(next);
                        }}
                      />
                    );
                  }}
                </form.Field>
              ))}
            </div>
          </Section>
        ))}
      </form>
      {review !== undefined && (
        <form.Subscribe selector={(state) => state.values}>
          {(values) => (
            <ReviewChanges
              open={reviewing}
              onOpenChange={setReviewing}
              onConfirm={() => void save(values)}
              pending={mutation.isPending}
              description={review}
              groups={changesOf(sections, original, values)}
              lost={lostEntries(fields, record ?? {}, values)}
            />
          )}
        </form.Subscribe>
      )}
    </section>
  );
}

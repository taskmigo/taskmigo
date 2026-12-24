"use client";

import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { formLinkVariants } from "@taskmigo/ui/Form";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Section } from "#/features/shared/Section.tsx";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { addressOf, type Action, type CallAction } from "../definition.ts";
import type { FieldOf, FormField, FormSection } from "../form-fields.ts";
import { readInherited, relationsOf, type FormValue, type FormValues } from "../form-values.ts";
import type { IconName } from "../icons.ts";
import type { AppRecord } from "../operations.ts";
import type { Template } from "../text.ts";
import { DynamicFields, FormFieldInput, hasMarkdown, type FormState } from "./FormFieldInput.tsx";
import { RecordHeading } from "./RecordHeading.tsx";
import type { Choice } from "./RelationList.tsx";
import { ReviewChanges, type ChangeGroup } from "./ReviewChanges.tsx";
import { useAppForm, useChoices } from "./use-app-form.ts";
import { useViews } from "./Views.tsx";
import { propertyGrid, Workspace } from "./Workspace.tsx";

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
  /** Puts the section marked as `aside` beside the texts that are written as Markdown. The texts name both areas. */
  workspace?: { main: string; aside: string } | undefined;
  /** Prepared texts that name the source of an inherited entry, by the text in the page file. */
  template: (text: string) => Template;
  /** The record that the form edits. Without one, the form creates something. */
  record?: AppRecord | undefined;
  submit: CallAction;
  cancel: Exclude<Action, { call: string }>;
  pages: Readonly<Record<string, string>>;
}

function without(items: readonly Choice[], others: readonly Choice[]) {
  const known = new Set(others.map(({ id }) => id));

  return items.filter(({ id }) => !known.has(id));
}

function choicesOf(value: FormValue | undefined, kind: string) {
  return relationsOf(value)[kind] ?? [];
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

    return [{ title: title ?? "", values, removed: [], added: [] }, ...relations];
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

/** Leads away from the form without saving. */
function CancelButton({
  action,
  label,
  pages,
}: {
  action: AppFormContent["cancel"];
  label: string;
  pages: AppFormContent["pages"];
}) {
  const { show } = useViews();

  return "navigate" in action ? (
    <Link href={addressOf(action.navigate, pages)} className={formLinkVariants("outline") + " flex-1 sm:flex-none"}>
      {label}
    </Link>
  ) : (
    <Button type="button" variant="outline" className="flex-1 sm:flex-none" onClick={() => show(action.show)}>
      {label}
    </Button>
  );
}

const wide = new Set<FormField["type"]>(["relations", "schema", "localized", "appearance"]);

function SectionFields({ section, state }: { section: FormSection; state: FormState }) {
  const fields = section.fields.map((field) => (
    <div key={field.name} className={wide.has(field.type) ? "min-w-0 sm:col-span-2" : "contents"}>
      <FormFieldInput field={field} state={state} />
    </div>
  ));

  const description = section.description !== undefined && (
    <p className="mb-4 text-sm text-muted-foreground">{section.description}</p>
  );

  // One field without a frame around it takes the whole width.
  if (section.title === undefined) {
    return (
      <div>
        {description}
        <div className="grid gap-5">{fields}</div>
      </div>
    );
  }

  return (
    <Section title={section.title}>
      {description}
      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">{fields}</div>
    </Section>
  );
}

/** The section beside the Markdown texts that its dynamic fields ask for. */
function WorkspaceFields({
  section,
  labels,
  state,
}: {
  section: FormSection;
  labels: { main: string; aside: string };
  state: FormState;
}) {
  const written = section.fields.filter((field): field is FieldOf<"dynamic"> => hasMarkdown(field, state));
  const beside = written.length > 0;
  // Another choice brings other texts, and an editor keeps nothing of the one before.
  const key = JSON.stringify(state.fields.map(({ name, type }) => type === "select" && state.values[name]));

  return (
    <Workspace
      main={
        beside
          ? {
              label: labels.main,
              bare: true,
              content: written.map((field) => (
                <DynamicFields key={field.name + key} field={field} state={state} markdown />
              )),
            }
          : undefined
      }
      aside={{
        label: labels.aside,
        title: section.title ?? labels.aside,
        content: (
          <div className={propertyGrid(beside)}>
            {section.fields.map((field) => (
              <FormFieldInput
                key={field.type === "dynamic" ? field.name + key : field.name}
                field={field}
                state={state}
              />
            ))}
          </div>
        ),
      }}
    />
  );
}

/** Shown instead of the inputs while there is nothing to choose from. */
function MissingChoices({
  missing,
  loading,
}: {
  missing: { text: string; error?: Error; retry?: () => void };
  loading: boolean;
}) {
  const t = useTranslations("components");
  const errorText = useErrorText();
  const { text, error, retry } = missing;

  return error ? (
    <Alert variant="destructive">
      <AlertTitle>{text}</AlertTitle>
      <AlertDescription>
        {errorText(error)}
        <Button type="button" variant="outline" className="mt-3" onClick={retry}>
          {t("retry")}
        </Button>
      </AlertDescription>
    </Alert>
  ) : (
    <p role={loading ? "status" : undefined}>{text}</p>
  );
}

/** A form that takes the whole page. */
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
  workspace,
  template,
  record,
  submit,
  cancel,
  pages,
}: AppFormContent) {
  const router = useRouter();
  const { show } = useViews();
  const [reviewing, setReviewing] = useState(false);
  const fields = sections.flatMap((section) => section.fields);
  const { records, missing, loading } = useChoices(fields);

  const { form, original, stateOf, isReady, save, failure, pending } = useAppForm({
    fields,
    record,
    choices: records,
    submit,
    pages,
    template,
    onUnchanged: () => {
      if ("navigate" in cancel) {
        router.push(addressOf(cancel.navigate, pages));
      } else {
        show(cancel.show);
      }
    },
    onReview: () => {
      setReviewing(review !== undefined);

      return review !== undefined;
    },
  });

  const draw = (state: FormState): ReactNode =>
    sections.map((section) =>
      section.aside && workspace ? (
        <WorkspaceFields key={section.fields[0]?.name} section={section} labels={workspace} state={state} />
      ) : (
        <SectionFields key={section.fields[0]?.name} section={section} state={state} />
      ),
    );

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
            <form.Subscribe selector={(state) => [state.values, state.isSubmitting] as const}>
              {([values, submitting]) => (
                <div className="flex w-full gap-2 sm:w-auto">
                  <CancelButton action={cancel} label={cancelLabel} pages={pages} />
                  {!missing && (
                    <Button
                      type="submit"
                      className="flex-1 sm:flex-none"
                      disabled={!isReady(values) || submitting || pending}
                    >
                      {submitting || pending ? submittingLabel : submitLabel}
                    </Button>
                  )}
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
        {failure && (
          <Alert variant="destructive">
            <AlertTitle>{failed ?? failure.reason}</AlertTitle>
            {failed !== undefined && failure.reason !== undefined && (
              <AlertDescription>{failure.reason}</AlertDescription>
            )}
          </Alert>
        )}
        {missing ? (
          <MissingChoices missing={missing} loading={loading} />
        ) : (
          <form.Subscribe selector={(state) => state.values}>{(values) => draw(stateOf(values))}</form.Subscribe>
        )}
      </form>
      {review !== undefined && (
        <form.Subscribe selector={(state) => state.values}>
          {(values) => (
            <ReviewChanges
              open={reviewing}
              onOpenChange={setReviewing}
              onConfirm={() => {
                void save(values).then(() => setReviewing(false));
              }}
              pending={pending}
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

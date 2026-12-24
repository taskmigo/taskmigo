"use client";

import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { useState } from "react";
import { Section } from "#/features/shared/Section.tsx";
import { isMet } from "../conditions.ts";
import type { CallAction } from "../definition.ts";
import type { FormField, FormNote } from "../form-fields.ts";
import type { FormValues } from "../form-values.ts";
import type { AppRecord } from "../operations.ts";
import type { Template } from "../text.ts";
import { ConfirmDialog } from "./ConfirmDialog.tsx";
import { FormFieldInput } from "./FormFieldInput.tsx";
import { panelActions } from "./panel.ts";
import { useAppForm } from "./use-app-form.ts";

/** Edits some values of the record of the page in place. The page stays, and says when they are saved. */
export function PanelForm({
  title,
  submitLabel,
  submittingLabel,
  cancelLabel,
  failed,
  fields,
  notes,
  record,
  submit,
  pages,
  template,
}: {
  title: string;
  submitLabel: string;
  submittingLabel: string;
  cancelLabel: string;
  failed: string | undefined;
  fields: readonly FormField[];
  notes: readonly FormNote[];
  record: AppRecord;
  submit: CallAction;
  pages: Readonly<Record<string, string>>;
  template: (text: string) => Template;
}) {
  const [asking, setAsking] = useState(false);
  const { confirm } = submit;

  const mustAsk = (values: FormValues, original: FormValues) => {
    const when = confirm?.when;
    const ask = confirm !== undefined && (!when || (isMet(when, values) && !isMet(when, original)));
    setAsking(ask);

    return ask;
  };

  const { form, stateOf, isChanged, isReady, save, failure, pending, saved, reset } = useAppForm({
    fields,
    record,
    submit,
    pages,
    template,
    onReview: mustAsk,
  });

  return (
    <Section title={title}>
      {/* react-doctor-disable-next-line react-doctor/no-prevent-default */}
      <form
        className="space-y-4"
        onSubmit={(event) => {
          // TanStack Form owns submission; the browser must not also submit the form.
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <form.Subscribe selector={(state) => state.values}>
          {(values) => {
            const changed = isChanged(values);

            return (
              <>
                {fields.map((field) => (
                  <FormFieldInput key={field.name} field={field} state={stateOf(values)} />
                ))}
                {notes
                  .filter(({ visible }) => isMet(visible, record))
                  .map(({ text }) => (
                    <p key={text} className="text-sm text-muted-foreground">
                      {text}
                    </p>
                  ))}
                {saved !== undefined && (
                  <p role="status" className="text-sm">
                    {saved}
                  </p>
                )}
                {failure && (
                  <Alert variant="destructive">
                    <AlertTitle>{failed ?? failure.reason}</AlertTitle>
                    {failed !== undefined && failure.reason !== undefined && (
                      <AlertDescription>{failure.reason}</AlertDescription>
                    )}
                  </Alert>
                )}
                <div className={panelActions}>
                  <Button type="button" variant="outline" disabled={!changed || pending} onClick={reset}>
                    {cancelLabel}
                  </Button>
                  <Button type="submit" disabled={!changed || !isReady(values) || pending}>
                    {pending ? submittingLabel : submitLabel}
                  </Button>
                </div>
                {confirm && (
                  <ConfirmDialog
                    open={asking}
                    onOpenChange={setAsking}
                    texts={confirm}
                    onConfirm={() => {
                      setAsking(false);
                      void save(values);
                    }}
                  />
                )}
              </>
            );
          }}
        </form.Subscribe>
      </form>
    </Section>
  );
}

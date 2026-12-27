"use client";

import { useForm } from "@tanstack/react-form";
import type { PlaygroundDraft } from "@taskmigo/protocol";
import { Alert, AlertDescription } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@taskmigo/ui/Dialog";
import type { DialogControl } from "@taskmigo/ui/Dialogs";
import { FormInput, FormSelectTrigger } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { Form } from "#/internal/shared/Form.tsx";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";
import { useCreateStatement } from "./playground-queries.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";

const failures = new Map([
  [400, "rejected"],
  [422, "rejected"],
  [403, "forbidden"],
  [404, "roleMissing"],
  [409, "roleBuiltIn"],
] as const);

const failure = (error: Error) =>
  (error instanceof SdkRequestError && failures.get(error.status as 400)) || "unconfirmed";

/** One named Organization or Project needs its identity, so it is chosen through the API. */
const choices = ["instance", "every_organization", "every_project", "everywhere"] as const;

const emptyStatement = { code: "", description: "", appliesTo: "instance" as (typeof choices)[number] };
const requireCode = ({ value }: { value: typeof emptyStatement }) => (value.code.trim() ? undefined : "blank");

/** Stores the draft under a code and adds it to the chosen Roles. Resolves to the code. */
export function CreateStatementDialog({
  draft,
  roleNames,
  dialog,
}: {
  draft: PlaygroundDraft;
  roleNames: readonly string[];
  dialog: DialogControl<string>;
}) {
  const t = useTranslations("statementPlayground.create");
  const mutation = useCreateStatement();
  const errorText = useErrorText();
  const id = useId();
  const items = choices.map((value) => ({ value, label: t(`appliesTo.${value}`) }));

  const form = useForm({
    defaultValues: emptyStatement,
    validators: { onMount: requireCode, onChange: requireCode },
    // The dialog keeps the error, and the form keeps every entered value.
    onSubmit: async ({ value }) =>
      dialog.run(async () => {
        const code = value.code.trim();
        const description = value.description.trim();

        await mutation.mutateAsync({
          code,
          ...(description && { description }),
          statement: { ...draft, appliesTo: { kind: value.appliesTo } },
        });

        dialog.close(code);
      }),
  });

  return (
    <Dialog {...dialog.root}>
      <DialogContent>
        <Form form={form} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
            <DialogDescription>
              {roleNames.length > 0 ? t("assigned", { roles: roleNames.join(", ") }) : t("unassigned")}
            </DialogDescription>
          </DialogHeader>
          {dialog.error && (
            <Alert variant="destructive">
              <AlertDescription>{errorText(dialog.error, t(`failure.${failure(dialog.error)}`))}</AlertDescription>
            </Alert>
          )}
          <div className="space-y-2">
            <Label htmlFor={id + "-code"}>{t("code")}</Label>
            <form.Field name="code">
              {(field) => (
                <FormInput
                  id={id + "-code"}
                  required
                  minLength={6}
                  maxLength={255}
                  spellCheck={false}
                  autoComplete="off"
                  className="font-mono text-sm"
                  placeholder="ticket_critical_deny"
                  value={field.state.value}
                  onChange={(event) => field.handleChange(event.target.value)}
                />
              )}
            </form.Field>
          </div>
          <div className="space-y-2">
            <Label htmlFor={id + "-description"}>{t("description")}</Label>
            <form.Field name="description">
              {(field) => (
                <FormInput
                  id={id + "-description"}
                  maxLength={1000}
                  value={field.state.value}
                  onChange={(event) => field.handleChange(event.target.value)}
                />
              )}
            </form.Field>
          </div>
          <div className="space-y-2">
            <Label htmlFor={id + "-applies-to"}>{t("appliesTo.label")}</Label>
            <form.Field name="appliesTo">
              {(field) => (
                <Select
                  items={items}
                  value={field.state.value}
                  onValueChange={(next) => next !== null && field.handleChange(next)}
                >
                  <FormSelectTrigger id={id + "-applies-to"}>
                    <SelectValue />
                  </FormSelectTrigger>
                  <SelectContent>
                    {items.map(({ value, label }) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </form.Field>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={dialog.pending} onClick={() => dialog.close()}>
              {t("cancel")}
            </Button>
            <form.Subscribe selector={(state) => state.canSubmit}>
              {(canSubmit) => (
                <Button type="submit" disabled={!canSubmit || dialog.pending}>
                  {t(dialog.pending ? "creating" : "submit")}
                </Button>
              )}
            </form.Subscribe>
          </DialogFooter>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

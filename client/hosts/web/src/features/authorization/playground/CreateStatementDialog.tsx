"use client";

import { useForm } from "@tanstack/react-form";
import type { PlaygroundDraft } from "@taskmigo/protocol";
import { Alert, AlertDescription } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@taskmigo/ui/Dialog";
import { FormInput } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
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
  [409, "codeTaken"],
] as const);

const failure = (error: Error) =>
  (error instanceof SdkRequestError && failures.get(error.status as 400)) || "unconfirmed";

const emptyStatement = { code: "", description: "" };
const requireCode = ({ value }: { value: typeof emptyStatement }) => (value.code.trim() ? undefined : "blank");

function CreateForm({
  draft,
  roleNames,
  onCancel,
  onCreated,
}: {
  draft: PlaygroundDraft;
  roleNames: readonly string[];
  onCancel: () => void;
  onCreated: (code: string) => void;
}) {
  const t = useTranslations("statementPlayground.create");
  const mutation = useCreateStatement();
  const errorText = useErrorText();
  const id = useId();

  const form = useForm({
    defaultValues: emptyStatement,
    validators: { onMount: requireCode, onChange: requireCode },
    onSubmit: async ({ value }) => {
      const code = value.code.trim();
      const description = value.description.trim();

      // The mutation keeps the error, and the form keeps every entered value.
      await mutation
        .mutateAsync(
          { code, ...(description && { description }), statement: draft },
          { onSuccess: () => onCreated(code) },
        )
        .catch(() => {});
    },
  });

  return (
    <Form form={form} className="space-y-4">
      <DialogHeader>
        <DialogTitle>{t("title")}</DialogTitle>
        <DialogDescription>
          {roleNames.length > 0 ? t("assigned", { roles: roleNames.join(", ") }) : t("unassigned")}
        </DialogDescription>
      </DialogHeader>
      {mutation.error && (
        <Alert variant="destructive">
          <AlertDescription>{errorText(mutation.error, t(`failure.${failure(mutation.error)}`))}</AlertDescription>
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
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          {t("cancel")}
        </Button>
        <form.Subscribe selector={(state) => state.canSubmit}>
          {(canSubmit) => (
            <Button type="submit" disabled={!canSubmit || mutation.isPending}>
              {t(mutation.isPending ? "creating" : "submit")}
            </Button>
          )}
        </form.Subscribe>
      </DialogFooter>
    </Form>
  );
}

/** Stores the draft under a code and adds it to the chosen Roles. */
export function CreateStatementDialog({
  open,
  onOpenChange,
  ...form
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  draft: PlaygroundDraft;
  roleNames: readonly string[];
  onCreated: (code: string) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>{open && <CreateForm {...form} onCancel={() => onOpenChange(false)} />}</DialogContent>
    </Dialog>
  );
}

"use client";

import type { PlaygroundDraft } from "@taskmigo/protocol";
import { Alert, AlertDescription } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@taskmigo/ui/Dialog";
import { FormInput } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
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
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const id = useId();
  const name = code.trim();

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();

        mutation.mutate(
          { code: name, ...(description.trim() && { description: description.trim() }), statement: draft },
          { onSuccess: () => onCreated(name) },
        );
      }}
    >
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
        <FormInput
          id={id + "-code"}
          required
          minLength={6}
          maxLength={255}
          spellCheck={false}
          autoComplete="off"
          className="font-mono text-sm"
          placeholder="ticket_critical_deny"
          value={code}
          onChange={(event) => setCode(event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor={id + "-description"}>{t("description")}</Label>
        <FormInput
          id={id + "-description"}
          maxLength={1000}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          {t("cancel")}
        </Button>
        <Button type="submit" disabled={!name || mutation.isPending}>
          {t(mutation.isPending ? "creating" : "submit")}
        </Button>
      </DialogFooter>
    </form>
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

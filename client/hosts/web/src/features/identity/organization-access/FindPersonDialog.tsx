"use client";

import { useForm, useSelector } from "@tanstack/react-form";
import { useSDK } from "@taskmigo/sdk-react";
import { Alert, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@taskmigo/ui/Dialog";
import type { DialogControl } from "@taskmigo/ui/Dialogs";
import { FormInput } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { Form } from "#/internal/shared/Form.tsx";
import { SdkRequestError, unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";

/** Finds a person by their exact username, for somebody who may not list the People of the Instance. */
export function FindPersonDialog({
  organizationId,
  dialog,
}: {
  organizationId: string;
  dialog: DialogControl<string>;
}) {
  const t = useTranslations("organizationAccess.find");
  const sdk = useSDK();
  const errorText = useErrorText();
  const id = useId();

  const form = useForm({
    defaultValues: { username: "" },
    validators: {
      onChange: ({ value }) => (value.username.trim() ? undefined : "blank"),
      onMount: () => "blank",
    },
    listeners: { onChange: () => dialog.clearError() },
    onSubmit: async ({ value }) =>
      dialog.run(async () => {
        const found = unwrapSdkResult(
          await sdk.organizationPeople.lookup({ username: value.username.trim(), accessScope: { organizationId } }),
        );

        dialog.close(found.data.userId);
      }),
  });

  const canSubmit = useSelector(form.store, (state) => state.canSubmit);
  const unknown = dialog.error instanceof SdkRequestError && dialog.error.status === 404;

  return (
    <Dialog {...dialog.root}>
      <DialogContent>
        <Form form={form} className="min-w-0 space-y-4">
          <DialogHeader>
            <DialogTitle className="pr-6">{t("title")}</DialogTitle>
            <DialogDescription>{t("description")}</DialogDescription>
          </DialogHeader>
          {dialog.error !== undefined && dialog.error !== null && (
            <Alert variant="destructive">
              <AlertTitle>{unknown ? t("unknown") : errorText(dialog.error, t("failed"))}</AlertTitle>
            </Alert>
          )}
          <form.Field name="username">
            {(field) => (
              <div className="min-w-0 space-y-2">
                <Label htmlFor={id}>{t("username")}</Label>
                <FormInput
                  id={id}
                  required
                  autoComplete="off"
                  autoCapitalize="none"
                  disabled={dialog.pending}
                  value={field.state.value}
                  onChange={(event) => field.handleChange(event.target.value)}
                />
              </div>
            )}
          </form.Field>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={dialog.pending} onClick={() => dialog.close()}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={!canSubmit || dialog.pending}>
              {t(dialog.pending ? "pending" : "submit")}
            </Button>
          </DialogFooter>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

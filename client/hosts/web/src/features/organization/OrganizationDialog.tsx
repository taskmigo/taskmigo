"use client";

import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@taskmigo/ui/Dialog";
import type { DialogControl } from "@taskmigo/ui/Dialogs";
import { useTranslations } from "next-intl";
import type { ComponentProps, ReactNode } from "react";
import { Form } from "#/internal/shared/Form.tsx";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import type { organizationFailure } from "./organization-model.ts";

/** The frame of a form that changes one Organization. It stays open with the reason when the change is refused. */
export function OrganizationDialog({
  action,
  name,
  form,
  failure,
  canSubmit,
  dialog,
  children,
}: {
  action: "create" | "rename" | "move";
  name: string;
  form: ComponentProps<typeof Form>["form"];
  failure: ReturnType<typeof organizationFailure> | undefined;
  canSubmit: boolean;
  dialog: DialogControl;
  children: ReactNode;
}) {
  const t = useTranslations("organizations");
  const errorText = useErrorText();

  return (
    <Dialog {...dialog.root}>
      <DialogContent>
        <Form form={form} className="min-w-0 space-y-4">
          <DialogHeader>
            <DialogTitle className="pr-6 wrap-anywhere">{t(`${action}.title`, { name })}</DialogTitle>
            <DialogDescription>{t(`${action}.description`)}</DialogDescription>
          </DialogHeader>
          {failure && (
            <Alert variant="destructive">
              <AlertTitle>{t(`${action}.failed`)}</AlertTitle>
              <AlertDescription>{errorText(dialog.error, t(`failure.${failure}`))}</AlertDescription>
            </Alert>
          )}
          {children}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={dialog.pending} onClick={() => dialog.close()}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={!canSubmit || dialog.pending}>
              {t(dialog.pending ? `${action}.pending` : `${action}.submit`)}
            </Button>
          </DialogFooter>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

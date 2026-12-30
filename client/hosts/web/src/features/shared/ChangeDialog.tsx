"use client";

import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@taskmigo/ui/Dialog";
import type { DialogControl } from "@taskmigo/ui/Dialogs";
import type { ComponentProps, ReactNode } from "react";
import { Form } from "#/internal/shared/Form.tsx";

/** The frame of a form that changes one thing. It stays open with the reason when the change is refused. */
export function ChangeDialog({
  title,
  description,
  form,
  failure,
  labels,
  canSubmit,
  dialog,
  children,
}: {
  title: string;
  description: string;
  form: ComponentProps<typeof Form>["form"];
  /** Why the change was not made; missing until one was refused. */
  failure: { title: string; description: ReactNode } | undefined;
  labels: { cancel: string; submit: string; pending: string };
  canSubmit: boolean;
  dialog: DialogControl;
  children: ReactNode;
}) {
  return (
    <Dialog {...dialog.root}>
      <DialogContent>
        <Form form={form} className="min-w-0 space-y-4">
          <DialogHeader>
            <DialogTitle className="pr-6 wrap-anywhere">{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          {failure && (
            <Alert variant="destructive">
              <AlertTitle>{failure.title}</AlertTitle>
              <AlertDescription>{failure.description}</AlertDescription>
            </Alert>
          )}
          {children}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={dialog.pending} onClick={() => dialog.close()}>
              {labels.cancel}
            </Button>
            <Button type="submit" disabled={!canSubmit || dialog.pending}>
              {dialog.pending ? labels.pending : labels.submit}
            </Button>
          </DialogFooter>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

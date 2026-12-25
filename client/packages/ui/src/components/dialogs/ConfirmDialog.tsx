"use client";

import { Alert, AlertDescription, AlertTitle } from "@taskmigo/shadcn/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@taskmigo/shadcn/alert-dialog";
import type { DialogControl } from "./dialogs-context";

interface Question {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
}

/** Work that the dialog waits for. It closes when the work succeeds, and shows the failure when it does not. */
interface Work {
  onConfirm: () => Promise<unknown>;
  pendingLabel: string;
  failure: (error: Error) => { title: string; description?: string | undefined };
}

export type Confirmation = Question & (Work | { [Key in keyof Work]?: never });

/** The confirmation that `confirm` opens. */
export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  cancelLabel,
  pendingLabel,
  onConfirm,
  failure,
  dialog,
}: Confirmation & { dialog: DialogControl<true> }) {
  const failed = dialog.error && failure?.(dialog.error);

  async function confirm() {
    if (!onConfirm) {
      dialog.close(true);

      return;
    }

    await dialog.run(async () => {
      await onConfirm();
      dialog.close(true);
    });
  }

  return (
    <AlertDialog {...dialog.root}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {failed && (
          <Alert variant="destructive">
            <AlertTitle>{failed.title}</AlertTitle>
            {failed.description && <AlertDescription>{failed.description}</AlertDescription>}
          </Alert>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={dialog.pending}>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" disabled={dialog.pending} onClick={() => void confirm()}>
            {dialog.pending ? pendingLabel : confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

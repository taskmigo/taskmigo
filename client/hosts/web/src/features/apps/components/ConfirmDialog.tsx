"use client";

import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@taskmigo/ui/AlertDialog";
import type { ReactNode } from "react";
import type { CallAction } from "../definition.ts";

/** Asks before something that people should not start by accident. */
export function ConfirmDialog({
  open,
  onOpenChange,
  texts,
  pending = false,
  failure,
  onConfirm,
  trigger,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  texts: NonNullable<CallAction["confirm"]>;
  pending?: boolean;
  failure?: { title: string; description?: string | undefined } | undefined;
  onConfirm: () => void;
  /** What opens the dialog, and gets the focus back. */
  trigger?: ReactNode;
}) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!pending) {
          onOpenChange(next);
        }
      }}
    >
      {trigger}
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{texts.title}</AlertDialogTitle>
          <AlertDialogDescription>{texts.description}</AlertDialogDescription>
        </AlertDialogHeader>
        {failure && (
          <Alert variant="destructive">
            <AlertTitle>{failure.title}</AlertTitle>
            {failure.description !== undefined && <AlertDescription>{failure.description}</AlertDescription>}
          </Alert>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{texts.cancelLabel}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" disabled={pending} onClick={onConfirm}>
            {pending ? texts.submittingLabel : texts.submitLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

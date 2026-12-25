"use client";

import { AlertDialogContent as UpstreamAlertDialogContent } from "@taskmigo/shadcn/alert-dialog";
import type { ComponentProps } from "react";
import { DialogScope } from "../dialogs/DialogProvider";

/// The upstream alert dialog, in which another dialog can open.
export function AlertDialogContent({ children, ...properties }: ComponentProps<typeof UpstreamAlertDialogContent>) {
  return (
    <UpstreamAlertDialogContent {...properties}>
      <DialogScope>{children}</DialogScope>
    </UpstreamAlertDialogContent>
  );
}

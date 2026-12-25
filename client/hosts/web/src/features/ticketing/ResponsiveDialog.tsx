"use client";

import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@taskmigo/ui/Dialog";
import type { DialogControl } from "@taskmigo/ui/Dialogs";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@taskmigo/ui/Sheet";
import type { ReactNode } from "react";
import { useMediaQuery } from "#/internal/shared/use-media-query.ts";

/** A bounded dialog on wide screens and a bottom sheet on compact ones; only the content scrolls. */
export function ResponsiveDialog({
  title,
  description,
  footer,
  children,
  dialog,
}: {
  title: string;
  description: string;
  footer: ReactNode;
  children: ReactNode;
  dialog: Pick<DialogControl, "root">;
}) {
  const wide = useMediaQuery("(min-width: 48rem)");
  const content = <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 md:px-6">{children}</div>;

  if (wide) {
    return (
      <Dialog {...dialog.root}>
        <DialogContent className="flex max-h-[85dvh] flex-col gap-0 p-0 sm:max-w-xl">
          <DialogHeader className="border-b p-6 pr-14 pb-4">
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          {content}
          <DialogFooter className="border-t px-6 py-4">{footer}</DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Sheet {...dialog.root}>
      <SheetContent side="bottom" className="max-h-[90dvh] gap-0 rounded-t-xl">
        <SheetHeader className="border-b pr-14">
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>
        {content}
        <SheetFooter className="mt-0 flex-row border-t [&>*]:flex-1">{footer}</SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

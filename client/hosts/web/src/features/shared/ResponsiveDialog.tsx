"use client";

import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@taskmigo/ui/Dialog";
import type { DialogControl } from "@taskmigo/ui/Dialogs";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@taskmigo/ui/Sheet";
import type { ReactNode, Ref } from "react";
import { useMediaQuery } from "#/internal/shared/use-media-query.ts";

/** A bounded dialog on wide screens and a bottom sheet on compact ones; only the content scrolls. */
export function ResponsiveDialog({
  title,
  description,
  above,
  below,
  footer,
  steady = false,
  contentRef,
  children,
  dialog,
}: {
  title: string;
  description: string;
  /** Stays in place above the content, such as its search. */
  above?: ReactNode;
  /** Stays in place below the content, such as its pages. It brings its own spacing. */
  below?: ReactNode;
  footer?: ReactNode;
  /** Keeps one size and position while the content changes. In a very low window the whole dialog scrolls instead. */
  steady?: boolean;
  /** The part that scrolls. */
  contentRef?: Ref<HTMLDivElement> | undefined;
  children: ReactNode;
  dialog: Pick<DialogControl, "root">;
}) {
  const wide = useMediaQuery("(min-width: 48rem)");

  const content = (
    <>
      {above && <div className="shrink-0 border-b p-4 md:px-6">{above}</div>}
      <div
        ref={contentRef}
        className={`flex-1 overflow-y-auto p-4 md:px-6 ${steady ? "min-h-44 shrink-0" : "min-h-0 overscroll-contain"}`}
      >
        {children}
      </div>
      {below}
    </>
  );

  if (wide) {
    return (
      <Dialog {...dialog.root}>
        <DialogContent
          className={`flex max-h-[85dvh] flex-col gap-0 p-0 sm:max-w-xl ${steady ? "h-176 overflow-y-auto overscroll-contain" : ""}`}
        >
          <DialogHeader className="border-b p-6 pr-14 pb-4">
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          {content}
          {footer && <DialogFooter className="border-t px-6 py-4">{footer}</DialogFooter>}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Sheet {...dialog.root}>
      <SheetContent
        side="bottom"
        className={`max-h-[90dvh] gap-0 rounded-t-xl ${steady ? "overflow-y-auto overscroll-contain data-[side=bottom]:h-[90dvh]" : ""}`}
      >
        <SheetHeader className="border-b pr-14">
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>
        {content}
        {footer && <SheetFooter className="mt-0 flex-row border-t [&>*]:flex-1">{footer}</SheetFooter>}
      </SheetContent>
    </Sheet>
  );
}

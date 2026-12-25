"use client";

import { Button } from "@taskmigo/shadcn/button";
import { SheetClose, SheetContent as UpstreamSheetContent } from "@taskmigo/shadcn/sheet";
import { cn } from "cn";
import { XIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { useUiLabels } from "../../labels/UiLabels";
import { DialogScope } from "../dialogs/DialogProvider";

/// A `workspace` sheet covers a compact screen and takes 780px beside the page on wider ones.
const workspace = "gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-[780px]";

/// The upstream sheet with its close button named in the viewer's language.
export function SheetContent({
  children,
  showCloseButton = true,
  size = "default",
  className,
  ...properties
}: Omit<ComponentProps<typeof UpstreamSheetContent>, "showCloseButton" | "className"> & {
  showCloseButton?: boolean;
  size?: "default" | "workspace";
  className?: string;
}) {
  const { close } = useUiLabels();

  return (
    <UpstreamSheetContent
      showCloseButton={false}
      className={cn(size === "workspace" && workspace, className)}
      {...properties}
    >
      <DialogScope>{children}</DialogScope>
      {showCloseButton && (
        <SheetClose render={<Button variant="ghost" className="absolute top-4 right-4" size="icon-sm" />}>
          <XIcon />
          <span className="sr-only">{close}</span>
        </SheetClose>
      )}
    </UpstreamSheetContent>
  );
}

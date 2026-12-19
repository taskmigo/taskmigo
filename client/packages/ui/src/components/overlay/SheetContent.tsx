"use client";

import { Button } from "@taskmigo/shadcn/button";
import { SheetClose, SheetContent as UpstreamSheetContent } from "@taskmigo/shadcn/sheet";
import { XIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { useUiLabels } from "../../labels/UiLabels";

/// The upstream sheet with its close button named in the viewer's language.
export function SheetContent({
  children,
  showCloseButton = true,
  ...properties
}: Omit<ComponentProps<typeof UpstreamSheetContent>, "showCloseButton"> & { showCloseButton?: boolean }) {
  const { close } = useUiLabels();

  return (
    <UpstreamSheetContent showCloseButton={false} {...properties}>
      {children}
      {showCloseButton && (
        <SheetClose render={<Button variant="ghost" className="absolute top-4 right-4" size="icon-sm" />}>
          <XIcon />
          <span className="sr-only">{close}</span>
        </SheetClose>
      )}
    </UpstreamSheetContent>
  );
}

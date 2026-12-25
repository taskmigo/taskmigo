"use client";

import { Button } from "@taskmigo/shadcn/button";
import { DialogClose, DialogContent as UpstreamDialogContent } from "@taskmigo/shadcn/dialog";
import { XIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { useUiLabels } from "../../labels/UiLabels";
import { DialogScope } from "../dialogs/DialogProvider";

/// The upstream dialog with its close button named in the viewer's language.
export function DialogContent({
  children,
  showCloseButton = true,
  ...properties
}: Omit<ComponentProps<typeof UpstreamDialogContent>, "showCloseButton"> & { showCloseButton?: boolean }) {
  const { close } = useUiLabels();

  return (
    <UpstreamDialogContent showCloseButton={false} {...properties}>
      <DialogScope>{children}</DialogScope>
      {showCloseButton && (
        <DialogClose render={<Button variant="ghost" className="absolute top-4 right-4" size="icon-sm" />}>
          <XIcon />
          <span className="sr-only">{close}</span>
        </DialogClose>
      )}
    </UpstreamDialogContent>
  );
}

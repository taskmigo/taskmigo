"use client";

import { SelectContent as ShadcnSelectContent } from "@taskmigo/shadcn/select";
import type { ComponentProps } from "react";

/**
 * The Select popup, anchored below its trigger by default. Shadcn's default overlays the trigger so the selected
 * item sits on the field, which hides the field's own label and value and reads as misaligned in forms.
 */
export function SelectContent({
  alignItemWithTrigger = false,
  ...properties
}: ComponentProps<typeof ShadcnSelectContent>) {
  return <ShadcnSelectContent alignItemWithTrigger={alignItemWithTrigger} {...properties} />;
}

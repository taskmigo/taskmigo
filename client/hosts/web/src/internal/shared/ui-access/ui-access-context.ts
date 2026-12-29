"use client";

import { createContext, use, useCallback } from "react";
import type { UIResourceFamilyId, UIResourceId } from "./ui-resources.generated.ts";

/*
 * What the screens ask about protected parts. It imports nothing that reads the decisions, so a feature that hides a
 * part does not depend on the connection that the provider reads them through.
 */

export type UIDecision = "loading" | "allowed" | "denied" | "failed";

export interface UIAccess {
  decide: (id: string) => UIDecision;
  /** Some decisions could not be read. */
  failed: boolean;
  /** The server knows other names than this client was built with. */
  outdated: boolean;
  retry: () => void;
}

export const UIAccessContext = createContext<UIAccess>({
  decide: () => "denied",
  failed: false,
  outdated: false,
  retry: () => {},
});

export function useUIAccessState() {
  return use(UIAccessContext);
}

/** Whether the signed-in User may see a protected part that has no element of its own, such as a menu entry. */
export function useUIAccess(id: UIResourceId): UIDecision {
  return use(UIAccessContext).decide(id);
}

/** Whether a declared part is shown. It is not while the decisions are read. */
export function useShown(part: { id: UIResourceId }) {
  return useUIAccess(part.id) === "allowed";
}

/** Tells which members of a family, such as custom Fields, may be shown. */
export function useUIFamilyAccess(family: UIResourceFamilyId): (member: string) => boolean {
  const { decide } = use(UIAccessContext);

  return useCallback((member: string) => decide(`${family}.${member}`) === "allowed", [decide, family]);
}

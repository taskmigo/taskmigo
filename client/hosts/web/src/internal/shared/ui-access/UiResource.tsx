"use client";

import type { ReactNode } from "react";
import type { UIContext } from "./define.ts";
import { useUIAccess } from "./ui-access-context.ts";
import type { UIResourceId } from "./ui-resources.generated.ts";

/**
 * Shows its content only to a User who may see this part. It is absent while the decisions are read.
 *
 * `scripts/ui-resources.mjs` reads the element from the source, so write `id`, `label` and `context` as literals.
 */
export function UIResource({
  id,
  fallback,
  children,
}: {
  id: UIResourceId;
  /** What managers read when they pick the part. */
  label: string;
  context: UIContext;
  /** Shown to a User who may not see the part. */
  fallback?: ReactNode;
  children: ReactNode;
}) {
  const decision = useUIAccess(id);

  if (decision === "allowed") {
    return children;
  }

  return decision === "loading" ? undefined : fallback;
}

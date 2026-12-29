import type { ReactNode } from "react";
import { UIAccessContext } from "#/internal/shared/ui-access/ui-access-context.ts";

const everything = { decide: () => "allowed" as const, failed: false, outdated: false, retry: () => {} };

/** Shows every protected part, for tests of what a screen does rather than of who may see it. */
export function AllowedUI({ children }: { children: ReactNode }) {
  return <UIAccessContext value={everything}>{children}</UIAccessContext>;
}

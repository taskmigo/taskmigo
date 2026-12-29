import type { ReactNode } from "react";
import { UIAccessContext } from "#/internal/shared/ui-access/ui-access-context.ts";

/**
 * Decides every protected part for a test of a screen. It shows all of them but the `denied` names, and while
 * `loading` it has no answer yet.
 */
export function DecidedUi({
  denied = [],
  loading = false,
  children,
}: {
  denied?: readonly string[];
  loading?: boolean;
  children: ReactNode;
}) {
  const decide = (id: string) => {
    if (loading) {
      return "loading";
    }

    return denied.includes(id) ? "denied" : "allowed";
  };

  return (
    <UIAccessContext value={{ decide, failed: false, outdated: false, retry: () => {} }}>{children}</UIAccessContext>
  );
}

/** Shows every protected part, for tests of what a screen does rather than of who may see it. */
export function AllowedUi({ children }: { children: ReactNode }) {
  return <DecidedUi>{children}</DecidedUi>;
}

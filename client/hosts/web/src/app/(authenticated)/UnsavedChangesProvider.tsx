"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@taskmigo/ui/AlertDialog";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { holdTraversals } from "#/internal/runtime/unsaved-changes/history-gate.ts";
import {
  UnsavedChangesContext,
  type UnsavedChanges,
  type UnsavedCheck,
} from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";

/** The link that a click would open in this tab in place of the current page. */
function leavingLink(event: MouseEvent) {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return;
  }
  const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : undefined;

  if (
    !link ||
    (link.target && link.target !== "_self") ||
    link.hasAttribute("download") ||
    "discardsChanges" in link.dataset ||
    // The browser asks before it opens another site.
    link.origin !== location.origin ||
    (link.pathname === location.pathname && link.search === location.search)
  ) {
    return;
  }

  return link;
}

/**
 * Asks before the user loses unsaved changes by following a link, going Back or Forward, or closing the tab.
 * Next.js has no way to block a navigation, so the listeners run before its own. A link that discards the edits on
 * purpose, such as Cancel, carries `data-discards-changes`.
 */
export function UnsavedChangesProvider({ children }: { children: ReactNode }) {
  const t = useTranslations("unsavedChanges");
  const router = useRouter();
  const [checks] = useState(() => new Set<UnsavedCheck>());
  const [open, setOpen] = useState(false);
  const [leave, setLeave] = useState<() => void>();

  const guard = useMemo(() => {
    // A navigation that is overtaken by another leaves the form on the screen, so the next edit is guarded again.
    let released = false;
    const unsaved = () => !released && [...checks].some((check) => check());

    const ask = (action: () => void) => {
      setLeave(() => action);
      setOpen(true);
    };

    const value: UnsavedChanges = {
      register(check) {
        checks.add(check);
        released = false;

        return () => checks.delete(check);
      },
      confirmLeave: (action) => (unsaved() ? ask(action) : action()),
      release() {
        released = true;
      },
    };

    const rearm = () => {
      released = false;
    };

    return { unsaved, ask, rearm, value };
  }, [checks]);

  useEffect(() => {
    const { unsaved, ask, rearm } = guard;
    function click(event: MouseEvent) {
      const link = leavingLink(event);

      if (!link || !unsaved()) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      // A menu that held the link may close behind the dialog.
      ask(() => (link.isConnected ? link.click() : router.push(link.href)));
    }

    function unload(event: BeforeUnloadEvent) {
      if (unsaved()) {
        event.preventDefault();
      }
    }

    const openTraversals = holdTraversals((proceed) => {
      const hold = unsaved();

      if (hold) {
        ask(proceed);
      }

      return hold;
    });

    globalThis.addEventListener("click", click, { capture: true });
    window.addEventListener("beforeunload", unload);
    globalThis.addEventListener("input", rearm);

    return () => {
      openTraversals();
      globalThis.removeEventListener("click", click, { capture: true });
      window.removeEventListener("beforeunload", unload);
      globalThis.removeEventListener("input", rearm);
    };
  }, [guard, router]);

  return (
    <UnsavedChangesContext value={guard.value}>
      {children}
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("title")}</AlertDialogTitle>
            <AlertDialogDescription>{t("description")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("stay")}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                setOpen(false);
                guard.value.release();
                leave?.();
              }}
            >
              {t("leave")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </UnsavedChangesContext>
  );
}

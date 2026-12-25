"use client";

import { createContext, use, useEffect, useRef, useState, type ReactNode } from "react";
import { DialogStoreContext, OpenDialogsContext, type DialogStore, type OpenDialog } from "./dialogs-context";

/**
 * Safari does not focus a button or link that is pressed, so a dialog would have nothing to return the focus to.
 * Returns a function that focuses the last pressed one, unless the focus has moved elsewhere since.
 */
function useFocusPressed() {
  const pressed = useRef<HTMLElement>(undefined);

  useEffect(() => {
    const press = ({ target }: Event) => {
      pressed.current = (target instanceof Element && target.closest<HTMLElement>("a[href], button")) || undefined;
    };

    // Safari focuses the dialog around a pressed button instead.
    const forget = ({ target }: Event) => {
      if (pressed.current && !(target as Node).contains(pressed.current)) {
        pressed.current = undefined;
      }
    };

    document.addEventListener("pointerdown", press, { capture: true });
    document.addEventListener("focusin", forget);

    return () => {
      document.removeEventListener("pointerdown", press, { capture: true });
      document.removeEventListener("focusin", forget);
    };
  }, []);

  return () => pressed.current?.focus();
}

/** Holds the dialogs that `useDialogs` opens below it. `DialogOutlet` shows them. */
export function DialogProvider({ children }: { children: ReactNode }) {
  const [dialogs, setDialogs] = useState<readonly OpenDialog[]>([]);
  const focusPressed = useFocusPressed();

  const [store] = useState<DialogStore>(() => {
    const resolvers = new Map<number, OpenDialog["resolve"]>();
    let lastId = 0;

    return {
      add(dialog) {
        focusPressed();
        const id = ++lastId;
        resolvers.set(id, dialog.resolve);
        setDialogs((current) => [...current, { ...dialog, id, open: true }]);

        return id;
      },
      close(id, result) {
        setDialogs((current) => current.map((dialog) => (dialog.id === id ? { ...dialog, open: false } : dialog)));
        resolvers.get(id)?.(result);
        resolvers.delete(id);
      },
      remove(id) {
        setDialogs((current) => current.filter((dialog) => dialog.id !== id));
      },
    };
  });

  return (
    <DialogStoreContext value={store}>
      <OpenDialogsContext value={dialogs}>{children}</OpenDialogsContext>
    </DialogStoreContext>
  );
}

/**
 * Shows the open dialogs of the `DialogProvider` above it. They read context from here, not from the component that
 * opened them, so place it inside every provider that a dialog needs.
 */
export function DialogOutlet() {
  const store = use(DialogStoreContext);
  const dialogs = use(OpenDialogsContext);

  return dialogs.map((dialog) => (
    <DialogHost
      key={dialog.id}
      dialog={dialog}
      onClose={(result) => store?.close(dialog.id, result)}
      onClosed={() => store?.remove(dialog.id)}
    />
  ));
}

/** Whether the nearest `DialogProvider` belongs to a dialog whose content still has to show what it opens. */
const UnshownContext = createContext(false);

/**
 * Holds and shows the dialogs opened in it. The content of every dialog contains one, so a dialog that is opened from
 * another one nests in it: Escape closes only the inner one, and the page is dimmed once.
 */
export function DialogScope({ children }: { children: ReactNode }) {
  const unshown = use(UnshownContext);

  const content = (
    <UnshownContext value={false}>
      {children}
      <DialogOutlet />
    </UnshownContext>
  );

  return unshown ? content : <DialogProvider>{content}</DialogProvider>;
}

function DialogHost({
  dialog: { component: Component, properties, open },
  onClose,
  onClosed,
}: {
  dialog: OpenDialog;
  onClose: (result?: unknown) => void;
  /** Called once the closing animation ends. */
  onClosed: () => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Error>();
  // State is one render behind a second press.
  const running = useRef(false);

  async function run(action: () => Promise<unknown>) {
    if (running.current || !open) {
      return;
    }

    running.current = true;
    setPending(true);
    setError(undefined);
    try {
      await action();
    } catch (error_) {
      setError(error_ instanceof Error ? error_ : new Error(String(error_)));
    } finally {
      running.current = false;
      setPending(false);
    }
  }

  return (
    <DialogProvider>
      <UnshownContext value>
        <Component
          {...properties}
          dialog={{
            root: {
              open,
              onOpenChange: (next) => {
                if (!next && !running.current) {
                  onClose();
                }
              },
              onOpenChangeComplete: (next) => {
                if (!next) {
                  onClosed();
                }
              },
            },
            close: onClose,
            run,
            pending,
            error,
            clearError: () => setError(undefined),
          }}
        />
      </UnshownContext>
    </DialogProvider>
  );
}

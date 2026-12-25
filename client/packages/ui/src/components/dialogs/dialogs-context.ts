"use client";

import { createContext, use, useEffect, useMemo, useState, type ReactNode } from "react";
import { ConfirmDialog, type Confirmation } from "./ConfirmDialog";

/** What an open dialog receives as its `dialog` prop. `Result` is what the caller of `open` gets back. */
export interface DialogControl<Result = void> {
  /** Spread on the root: `Dialog`, `AlertDialog` or `Sheet`. */
  root: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onOpenChangeComplete: (open: boolean) => void;
  };
  /** Closes the dialog with a result. Without one the caller gets `undefined`, as when the user dismisses it. */
  close: (result?: Result) => void;
  /**
   * Runs the work of the dialog, one at a time. Meanwhile `pending` is true and the user cannot dismiss the dialog. A
   * failure keeps the dialog open and sets `error` until the next run.
   */
  run: (action: () => Promise<unknown>) => Promise<void>;
  pending: boolean;
  error: Error | undefined;
  /** Drops `error`, for a form that hides a failure on the next edit. */
  clearError: () => void;
}

export type DialogComponent<Properties extends object, Result> = (
  properties: Properties & { dialog: DialogControl<Result> },
) => ReactNode;

export interface OpenDialog {
  id: number;
  component: DialogComponent<object, unknown>;
  properties: object;
  open: boolean;
  resolve: (result: unknown) => void;
}

export interface DialogStore {
  add: (dialog: Pick<OpenDialog, "component" | "properties" | "resolve">) => number;
  close: (id: number, result?: unknown) => void;
  /** Forgets a closed dialog once its closing animation ended. */
  remove: (id: number) => void;
}

export const DialogStoreContext = createContext<DialogStore | undefined>(undefined);
export const OpenDialogsContext = createContext<readonly OpenDialog[]>([]);

export interface Dialogs {
  /**
   * Opens a dialog and resolves to its result, or to `undefined` when the user dismisses it. A component has one dialog
   * open at a time: another call meanwhile opens nothing and resolves to `undefined`.
   */
  open: <Properties extends object, Result>(
    component: DialogComponent<Properties, Result>,
    properties: Omit<Properties, "dialog">,
  ) => Promise<Result | undefined>;
  /** Asks before something that people should not start by accident. Resolves to whether they agreed. */
  confirm: (confirmation: Confirmation) => Promise<boolean>;
  /** Whether a dialog that this component opened is still open. */
  isOpen: boolean;
}

/** Opens dialogs from event handlers. They close when the component that opened them goes away. */
export function useDialogs(): Dialogs {
  const store = use(DialogStoreContext);

  if (!store) {
    throw new Error("useDialogs needs a DialogProvider above it.");
  }

  // The set serves the clean-up, which must not wait for a render.
  const [opened] = useState(() => new Set<number>());
  const [count, setCount] = useState(0);

  useEffect(
    () => () => {
      for (const id of opened) {
        store.close(id);
      }
    },
    [store, opened],
  );

  const actions = useMemo(() => {
    const open: Dialogs["open"] = async (component, properties) => {
      // A second press can reach the opener before the dialog takes the focus.
      if (opened.size > 0) {
        return;
      }

      return new Promise((resolve) => {
        const id = store.add({
          component: component as unknown as OpenDialog["component"],
          properties,
          resolve: (result) => {
            opened.delete(id);
            setCount(opened.size);
            resolve(result as never);
          },
        });

        opened.add(id);
        setCount(opened.size);
      });
    };

    return { open, confirm: async (confirmation: Confirmation) => (await open(ConfirmDialog, confirmation)) === true };
  }, [store, opened]);

  return { ...actions, isOpen: count > 0 };
}

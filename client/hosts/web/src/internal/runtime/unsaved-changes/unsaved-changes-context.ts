"use client";

import { createContext, use, useEffect, useEffectEvent } from "react";

/** Tells whether leaving now would lose something the user entered. */
export type UnsavedCheck = () => boolean;

export interface UnsavedChanges {
  /** Returns the function that removes the check. */
  register: (check: UnsavedCheck) => () => void;
  /** Runs the action at once, or after the user agrees to lose the unsaved changes. */
  confirmLeave: (leave: () => void) => void;
  /** Stops asking about the current edits, because they were saved or can no longer be kept. */
  release: () => void;
}

export const UnsavedChangesContext = createContext<UnsavedChanges>({
  register: () => () => {},
  confirmLeave: (leave) => leave(),
  release: () => {},
});

export function useUnsavedChanges() {
  return use(UnsavedChangesContext);
}

/** Asks before the user leaves the page while the check is true. The check runs only when the user tries to leave. */
export function useWarnBeforeLeaving(check: UnsavedCheck) {
  const { register } = useUnsavedChanges();
  // The registered check stays the same, and reads what the latest render gave.
  const latest = useEffectEvent(check);

  useEffect(() => register(() => latest()), [register]);
}

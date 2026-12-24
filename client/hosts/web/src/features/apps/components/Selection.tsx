"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { SelectedRow } from "./BulkActionDialog.tsx";

interface Selection {
  /** The rows that the user has selected on this page, by id. */
  rows: ReadonlyMap<string, SelectedRow>;
  change: (update: (current: ReadonlyMap<string, SelectedRow>) => ReadonlyMap<string, SelectedRow>) => void;
}

const SelectionContext = createContext<Selection>({ rows: new Map(), change: () => {} });

/** Shares the selected rows of a table with the buttons of the same page. */
export function SelectionProvider({ children }: { children: ReactNode }) {
  const [rows, change] = useState<ReadonlyMap<string, SelectedRow>>(new Map());
  const selection = useMemo(() => ({ rows, change }), [rows]);

  return <SelectionContext value={selection}>{children}</SelectionContext>;
}

export function useSelection() {
  return useContext(SelectionContext);
}

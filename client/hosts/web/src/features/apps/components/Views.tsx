"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

interface ViewState {
  view: string | undefined;
  show: (view: string) => void;
}

const ViewContext = createContext<ViewState>({ view: undefined, show: () => {} });

/** Keeps which view of the page is shown, such as reading a record or editing it. */
export function ViewProvider({ initial, children }: { initial: string | undefined; children: ReactNode }) {
  const [view, show] = useState(initial);
  const state = useMemo(() => ({ view, show }), [view]);

  return <ViewContext value={state}>{children}</ViewContext>;
}

export function useViews() {
  return useContext(ViewContext);
}

/** Draws a block only in its own view. Without one, the block belongs to every view. */
export function InView({ name, children }: { name: string | undefined; children: ReactNode }) {
  const { view } = useViews();

  return (name === undefined || view === name) && children;
}

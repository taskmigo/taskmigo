"use client";

import { createContext, useContext, type ReactNode } from "react";
import { englishLabels, type UiLabels } from "./labels";

const LabelsContext = createContext<UiLabels>(englishLabels);

/// Supplies the text that shared components show, in the viewer's language.
export function UiLabelsProvider({ labels, children }: { labels: UiLabels; children: ReactNode }) {
  return <LabelsContext value={labels}>{children}</LabelsContext>;
}

export function useUiLabels(): UiLabels {
  return useContext(LabelsContext);
}

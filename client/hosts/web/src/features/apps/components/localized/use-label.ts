"use client";

import { resolveText } from "@taskmigo/foundation/locale";
import type { LocalizedLabels } from "@taskmigo/protocol";
import { useLocale } from "next-intl";
import { useCallback } from "react";

/** Resolves a configured label in the viewer's language, or in its own English text when that translation is absent. */
export function useLabel() {
  const locale = useLocale();

  return useCallback((labels: LocalizedLabels) => resolveText(labels, locale), [locale]);
}

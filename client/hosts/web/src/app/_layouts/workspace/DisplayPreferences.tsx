"use client";

import type { AccountSettings } from "@taskmigo/protocol";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";

import { appearancePreference, setAppearance, usePreference, type Appearance } from "./display-preferences";
import { useChooseThemeColor, useThemeColor } from "./theme-color.ts";

type ThemeColor = AccountSettings["themeColor"];

const themeColors = [
  { value: "indigo", label: "themeColorIndigo", swatch: "linear-gradient(135deg, #4f46e5 50%, #a5b4fc 50%)" },
  { value: "blue", label: "themeColorBlue", swatch: "linear-gradient(135deg, #0000ff 50%, #4f8bff 50%)" },
] as const satisfies readonly { value: ThemeColor; label: string; swatch: string }[];

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

/** Appearance and theme color choices shown in the account menu. */
export function DisplayPreferences() {
  const t = useTranslations("shell");
  const errorText = useErrorText();
  const appearance = usePreference(appearancePreference);
  const themeColor = useThemeColor();
  const { choose, error } = useChooseThemeColor();

  const appearances = [
    { value: "system", label: t("appearanceSystem"), icon: Monitor },
    { value: "light", label: t("appearanceLight"), icon: Sun },
    { value: "dark", label: t("appearanceDark"), icon: Moon },
  ] as const satisfies readonly { value: Appearance; label: string; icon: typeof Sun }[];

  return (
    <div className="space-y-2 border-t px-2 py-3">
      <Row label={t("appearance")}>
        <div role="group" aria-label={t("appearance")} className="flex gap-0.5 rounded-lg bg-muted p-0.5">
          {appearances.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-label={item.label}
              title={item.label}
              aria-pressed={appearance === item.value}
              className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm focus-visible:outline-2 focus-visible:outline-ring"
              onClick={() => setAppearance(item.value)}
            >
              <item.icon className="size-4" />
            </button>
          ))}
        </div>
      </Row>
      <Row label={t("themeColor")}>
        <div role="group" aria-label={t("themeColor")} className="flex items-center gap-2">
          {themeColors.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-label={t(option.label)}
              title={t(option.label)}
              aria-pressed={themeColor === option.value}
              className="size-6 rounded-full outline-offset-2 transition-shadow aria-pressed:ring-2 aria-pressed:ring-foreground/70 aria-pressed:ring-offset-2 aria-pressed:ring-offset-popover focus-visible:outline-2 focus-visible:outline-ring"
              style={{ background: option.swatch }}
              onClick={() => choose(option.value)}
            />
          ))}
        </div>
      </Row>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {errorText(error, t("themeColorFailed"))}
        </p>
      )}
    </div>
  );
}

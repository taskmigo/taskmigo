"use client";

import type { AccountSettings } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import { Tabs, TabsList, TabsTrigger } from "@taskmigo/ui/Tabs";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";

import { FormSelectTrigger } from "@taskmigo/ui/Form";
import {
  appearancePreference,
  setAppearance,
  themeColorPreference,
  usePreference,
  type Appearance,
} from "./display-preferences";

const swatches = {
  indigo: "linear-gradient(135deg, #4f46e5 50%, #a5b4fc 50%)",
  blue: "linear-gradient(135deg, #0000ff 50%, #4f8bff 50%)",
} as const satisfies Record<AccountSettings["themeColor"], string>;

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <span className="text-sm text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

/** Appearance and theme color choices shown in the account menu. */
export function DisplayPreferences() {
  const t = useTranslations("shell");
  const sdk = useSDK();
  const appearance = usePreference(appearancePreference);
  const themeColor = usePreference(themeColorPreference);

  const appearances = [
    { value: "system", label: t("appearanceSystem"), icon: Monitor },
    { value: "light", label: t("appearanceLight"), icon: Sun },
    { value: "dark", label: t("appearanceDark"), icon: Moon },
  ] as const satisfies readonly { value: Appearance; label: string; icon: typeof Sun }[];

  const colors = (["indigo", "blue"] as const).map((value) => ({
    value,
    label: t(value === "indigo" ? "themeColorIndigo" : "themeColorBlue"),
  }));

  return (
    <div className="space-y-3 border-t px-2 py-3">
      <Row label={t("appearance")}>
        <Tabs value={appearance} onValueChange={(value) => setAppearance(value as Appearance)}>
          <TabsList appearance="segmented" aria-label={t("appearance")} className="w-full">
            {appearances.map((item) => (
              <TabsTrigger
                key={item.value}
                value={item.value}
                aria-label={item.label}
                title={item.label}
                className="flex-1"
              >
                <item.icon className="size-4" />
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </Row>
      <Row label={t("themeColor")}>
        <Select
          items={colors}
          value={themeColor}
          onValueChange={(value) => {
            if (value) {
              const next = value as AccountSettings["themeColor"];

              themeColorPreference.store(next);
              void sdk.accountSettings.change({ themeColor: next }).catch(() => {});
            }
          }}
        >
          <FormSelectTrigger aria-label={t("themeColor")} className="w-full">
            <SelectValue />
          </FormSelectTrigger>
          <SelectContent>
            {colors.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                <span className="flex items-center gap-2">
                  <span
                    className="size-3 shrink-0 rounded-full"
                    style={{ background: swatches[item.value] }}
                    aria-hidden="true"
                  />
                  {item.label}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Row>
    </div>
  );
}

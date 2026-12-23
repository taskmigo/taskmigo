"use client";

import { localeNames, supportedLocales, type LocalePreference } from "@taskmigo/foundation/locale";
import { FormSelectTrigger } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import { useSDK } from "@taskmigo/sdk-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";

export function LanguageSetting({
  preference,
  setLanguage,
}: {
  preference: LocalePreference;
  setLanguage: (language: LocalePreference) => Promise<void>;
}) {
  const t = useTranslations("account");
  const sdk = useSDK();
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  const items = [
    { value: "provider", label: t("languageProvider") },
    ...supportedLocales.map((locale) => ({ value: locale, label: localeNames[locale] })),
  ];

  return (
    <div className="space-y-2">
      <Label htmlFor="language">{t("language")}</Label>
      <Select
        items={items}
        value={preference}
        disabled={pending}
        onValueChange={(value) => {
          if (value) {
            const language = value as LocalePreference;

            startTransition(async () => {
              const saved = await sdk.accountSettings.change({ language }).then(
                (result) => result.ok,
                () => false,
              );

              setFailed(!saved);
              if (saved) {
                await setLanguage(language);
              }
            });
          }
        }}
      >
        <FormSelectTrigger id="language">
          <SelectValue />
        </FormSelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-sm text-muted-foreground">{t("languageHint")}</p>
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          {t("languageFailed")}
        </p>
      )}
    </div>
  );
}

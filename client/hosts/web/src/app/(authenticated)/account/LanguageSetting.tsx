"use client";

import { localeNames, supportedLocales, type LocalePreference } from "@taskmigo/foundation/locale";
import { FormSelectTrigger } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import { useSDK } from "@taskmigo/sdk-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";

export function LanguageSetting({
  preference,
  setLanguage,
}: {
  preference: LocalePreference;
  setLanguage: (language: LocalePreference) => Promise<void>;
}) {
  const t = useTranslations("account");
  const errorText = useErrorText();
  const sdk = useSDK();
  const [pending, startTransition] = useTransition();
  const [failure, setFailure] = useState<string>();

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
              try {
                unwrapSdkResult(await sdk.accountSettings.change({ language }));
              } catch (error) {
                setFailure(errorText(error, t("languageFailed")));

                return;
              }
              setFailure(undefined);
              await setLanguage(language);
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
      {failure && (
        <p role="alert" className="text-sm text-destructive">
          {failure}
        </p>
      )}
    </div>
  );
}

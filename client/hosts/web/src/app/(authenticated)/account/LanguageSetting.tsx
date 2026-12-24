"use client";

import { localeNames, supportedLocales, type LocalePreference } from "@taskmigo/foundation/locale";
import { FormSelectTrigger } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import { useTranslations } from "next-intl";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useAccountSettings, useChangeAccountSettings } from "../account-settings-queries.ts";

export function LanguageSetting({ preference }: { preference: LocalePreference }) {
  const t = useTranslations("account");
  const errorText = useErrorText();
  const { data: account } = useAccountSettings();
  const change = useChangeAccountSettings();

  const items = [
    { value: "provider", label: t("languageProvider") },
    ...supportedLocales.map((locale) => ({ value: locale, label: localeNames[locale] })),
  ];

  return (
    <div className="space-y-2">
      <Label htmlFor="language">{t("language")}</Label>
      <Select
        items={items}
        value={account?.language ?? preference}
        disabled={change.isPending}
        onValueChange={(value) => {
          if (value) {
            change.mutate({ language: value as LocalePreference });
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
      {change.error && (
        <p role="alert" className="text-sm text-destructive">
          {errorText(change.error, t("languageFailed"))}
        </p>
      )}
    </div>
  );
}

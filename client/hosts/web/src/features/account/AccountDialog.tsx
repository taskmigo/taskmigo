"use client";

import type { LocalePreference } from "@taskmigo/foundation/locale";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@taskmigo/ui/Dialog";
import { useTranslations } from "next-intl";
import type { ComponentProps } from "react";
import { LanguageSetting } from "./LanguageSetting.tsx";

/** The settings of the signed-in account. Each choice is saved at once, so there is nothing to submit. */
export function AccountDialog({
  open,
  onOpenChange,
  name,
  languagePreference,
  finalFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  name: string;
  languagePreference: LocalePreference;
} & Pick<ComponentProps<typeof DialogContent>, "finalFocus">) {
  const t = useTranslations("account");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto" finalFocus={finalFocus}>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("signedInAs", { name })}</DialogDescription>
        </DialogHeader>
        <LanguageSetting preference={languagePreference} />
      </DialogContent>
    </Dialog>
  );
}

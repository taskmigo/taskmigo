"use client";

import type { LocalePreference } from "@taskmigo/foundation/locale";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@taskmigo/ui/Dialog";
import type { DialogControl } from "@taskmigo/ui/Dialogs";
import { useTranslations } from "next-intl";
import type { ComponentProps } from "react";
import { LanguageSetting } from "./LanguageSetting.tsx";
import { OrderSettings } from "./OrderSettings.tsx";
import { TimeZoneSetting } from "./TimeZoneSetting.tsx";

/** The settings of the signed-in account. Each choice is saved at once, so there is nothing to submit. */
export function AccountDialog({
  name,
  languagePreference,
  finalFocus,
  dialog,
}: {
  name: string;
  languagePreference: LocalePreference;
  dialog: DialogControl;
} & Pick<ComponentProps<typeof DialogContent>, "finalFocus">) {
  const t = useTranslations("account");

  return (
    <Dialog {...dialog.root}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto" finalFocus={finalFocus}>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("signedInAs", { name })}</DialogDescription>
        </DialogHeader>
        <LanguageSetting preference={languagePreference} />
        <TimeZoneSetting />
        <OrderSettings />
      </DialogContent>
    </Dialog>
  );
}

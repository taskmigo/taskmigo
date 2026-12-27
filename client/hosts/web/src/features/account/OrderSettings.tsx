"use client";

import { useTranslations } from "next-intl";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useAccountSettings, useChangeAccountSettings } from "./account-settings-queries.ts";
import { OrderSelect } from "./OrderSelect.tsx";

/** The orders that discussions and comments start with, on every device. */
export function OrderSettings() {
  const t = useTranslations("account");
  const errorText = useErrorText();
  const { data: account } = useAccountSettings();
  const change = useChangeAccountSettings();

  return (
    <div className="space-y-4">
      <OrderSelect
        className="space-y-2"
        triggerClassName="w-full"
        label={t("discussionOrder")}
        value={account?.discussionOrder ?? "desc"}
        disabled={!account || change.isPending}
        onChange={(discussionOrder) => change.mutate({ discussionOrder })}
      />
      <OrderSelect
        className="space-y-2"
        triggerClassName="w-full"
        label={t("commentOrder")}
        value={account?.commentOrder ?? "desc"}
        disabled={!account || change.isPending}
        onChange={(commentOrder) => change.mutate({ commentOrder })}
      />
      {change.error && (
        <p role="alert" className="text-sm text-destructive">
          {errorText(change.error, t("orderFailed"))}
        </p>
      )}
    </div>
  );
}

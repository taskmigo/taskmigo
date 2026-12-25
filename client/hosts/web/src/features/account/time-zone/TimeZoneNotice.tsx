"use client";

import type { AccountSettings } from "@taskmigo/protocol";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { useTranslations } from "next-intl";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useAccountSettings, useChangeAccountSettings } from "../account-settings-queries.ts";
import { timeZonesByName } from "./time-zone-options.ts";
import { useTimeZones } from "./use-time-zone.ts";

const deviceFormat = new Intl.DateTimeFormat();

/** What the viewer should know about the time zone of the page: it is not the one they chose, or they chose none. */
export function TimeZoneNotice() {
  const t = useTranslations("timeZone");
  const settings = useAccountSettings();
  const account = settings.data;

  if (!account) {
    return (
      settings.isError && (
        <Alert className="mb-4">
          <AlertTitle>{t("unreadable")}</AlertTitle>
          <AlertDescription className="mt-2">
            <Button variant="outline" onClick={() => void settings.refetch()}>
              {t("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      )
    );
  }
  if (account.timeZone === null) {
    return <Suggestion />;
  }

  return (
    isUnsupported(account) && (
      <Alert className="mb-4">
        <AlertTitle>{t("unsupported", { timeZone: account.timeZone })}</AlertTitle>
      </Alert>
    )
  );
}

/** The server keeps a zone that it no longer supports, and sends the rules of UTC for it. */
function isUnsupported({ timeZone, timeZoneRules }: AccountSettings) {
  return timeZone !== timeZoneRules.name;
}

/** Offers the time zone of the device until the viewer answers. Either answer is saved, so it is asked only once. */
function Suggestion() {
  const t = useTranslations("timeZone");
  const errorText = useErrorText();
  const change = useChangeAccountSettings();
  const device = deviceFormat.resolvedOptions().timeZone;
  const zones = useTimeZones(device !== "UTC");
  const zone = timeZonesByName(zones.data ?? []).get(device);

  if (!zone || zone.name === "UTC") {
    return;
  }

  return (
    <Alert role="region" aria-label={t("suggestionLabel")} className="mb-4">
      <AlertTitle>{t("suggestion", { timeZone: zone.name })}</AlertTitle>
      <AlertDescription className="mt-2 space-y-2">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={change.isPending} onClick={() => change.mutate({ timeZone: zone.name })}>
            {t("use", { timeZone: zone.name })}
          </Button>
          <Button variant="outline" disabled={change.isPending} onClick={() => change.mutate({ timeZone: "UTC" })}>
            {t("keepUtc")}
          </Button>
        </div>
        {change.error && (
          <p role="alert" className="text-destructive">
            {errorText(change.error, t("saveFailed"))}
          </p>
        )}
      </AlertDescription>
    </Alert>
  );
}

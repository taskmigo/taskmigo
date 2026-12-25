"use client";

import { Button } from "@taskmigo/ui/Button";
import { Label } from "@taskmigo/ui/Label";
import { SearchSelect } from "@taskmigo/ui/SearchSelect";
import { useNow, useTranslations } from "next-intl";
import { useState } from "react";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useAccountSettings, useChangeAccountSettings } from "./account-settings-queries.ts";
import { Instant } from "./time-zone/Instant.tsx";
import { matchesTimeZone, timeZoneLabel } from "./time-zone/time-zone-options.ts";
import { offsetAt, type TimeZoneRules } from "./time-zone/time-zone-rules.ts";
import { useTimeZones } from "./time-zone/use-time-zone.ts";

export function TimeZoneSetting() {
  const t = useTranslations("account");
  const errorText = useErrorText();
  const settings = useAccountSettings();
  const change = useChangeAccountSettings();
  const [open, setOpen] = useState(false);
  const zones = useTimeZones(open);
  const account = settings.data;
  const rules = account?.timeZoneRules;
  // A lost answer is no failure when the account has the choice.
  const failed = change.isError && change.variables.timeZone !== account?.timeZone;
  const options = (zones.data ?? []).map((zone) => ({ ...zone, value: zone.name, label: timeZoneLabel(zone) }));

  let notice;
  if (zones.isPending) {
    notice = <p role="status">{t("timeZonesLoading")}</p>;
  } else if (zones.isError) {
    notice = (
      <div role="alert" className="space-y-2">
        <p className="text-destructive">{errorText(zones.error, t("timeZonesFailed"))}</p>
        <Button type="button" variant="outline" onClick={() => void zones.refetch()}>
          {t("retry")}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <Label htmlFor="time-zone">{t("timeZone")}</Label>
      <SearchSelect
        id="time-zone"
        // While a choice is saved it is the current one, so that it can be taken back.
        value={(change.isPending ? change.variables.timeZone : account?.timeZone) ?? undefined}
        options={options}
        matches={matchesTimeZone}
        searchLabel={t("timeZoneSearch")}
        notice={notice}
        disabled={!rules}
        onOpenChange={setOpen}
        onValueChange={(timeZone) => change.mutate({ timeZone })}
      >
        {rules ? <CurrentZone rules={rules} /> : t(settings.isError ? "timeZoneUnknown" : "loading")}
      </SearchSelect>
      <p className="text-sm text-muted-foreground">
        {t("timeZoneHint")} {rules && <CurrentTime />}
      </p>
      {change.isPending && (
        <p role="status" className="text-sm">
          {t("saving")}
        </p>
      )}
      {(change.isSuccess || (change.isError && !failed)) && (
        <p role="status" className="text-sm">
          {t("timeZoneSaved")}
        </p>
      )}
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          {errorText(change.error, t("timeZoneFailed"))}
        </p>
      )}
    </div>
  );
}

// These two follow the clock on their own, so that the setting and its long list do not render every second.
const everySecond = { updateInterval: 1000 };

function CurrentZone({ rules }: { rules: TimeZoneRules }) {
  return timeZoneLabel({ name: rules.name, offset: offsetAt(rules, useNow(everySecond)) });
}

function CurrentTime() {
  const t = useTranslations("account");
  const now = useNow(everySecond).toISOString();

  return t.rich("timeZoneNow", { now: () => <Instant at={now} /> });
}

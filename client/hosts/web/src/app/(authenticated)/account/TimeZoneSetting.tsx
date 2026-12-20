"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@taskmigo/ui/Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@taskmigo/ui/Dialog";
import { FormInput, FormSelectTrigger } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useSDK } from "@taskmigo/sdk-react";
import type { TimeZoneCatalog } from "@taskmigo/protocol";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useSessionRecovery } from "#/internal/runtime/session/session-recovery.ts";
import { wallTimeDate } from "#/features/shared/timezone/wall-time.ts";
import { timeZonePreferenceKey, useTimeZonePreference } from "#/features/shared/timezone/UseTimezone.tsx";

export function TimeZoneSetting() {
  const t = useTranslations("timezone");
  const format = useFormatter();
  const preference = useTimeZonePreference();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const confirmed = preference.data;

  if (confirmed && !confirmed.editable) {
    return;
  }

  return (
    <div className="space-y-2">
      <Label htmlFor="timezone-setting">{t("label")}</Label>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          id="timezone-setting"
          type="button"
          variant="outline"
          disabled={!confirmed}
          onClick={() => setOpen(true)}
        >
          {confirmed ? confirmed.effectiveTimeZone + " (UTC" + confirmed.offset + ")" : t("loading")}
        </Button>
        {preference.isError && (
          <Button type="button" variant="outline" onClick={() => void preference.refetch()}>
            {t("retry")}
          </Button>
        )}
      </div>
      {preference.isError && (
        <p role="alert" className="text-sm text-destructive">
          {t("failed")}
        </p>
      )}
      {confirmed?.unavailable && (
        <p role="alert" className="text-sm text-destructive">
          {t("warning")}
        </p>
      )}
      {confirmed && (
        <p className="text-sm text-muted-foreground">
          {t("preview")}:{" "}
          {format.dateTime(wallTimeDate(confirmed.localTime), {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: "UTC",
          })}{" "}
          (UTC{confirmed.offset})
        </p>
      )}
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!saving) {
            setOpen(next);
          }
        }}
      >
        <DialogContent>
          {open && confirmed && (
            <TimeZonePicker
              initial={confirmed.timeZone}
              onClose={() => setOpen(false)}
              saving={saving}
              setSaving={setSaving}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function TimeZonePicker({
  initial,
  onClose,
  saving,
  setSaving,
}: {
  initial: string;
  onClose: () => void;
  saving: boolean;
  setSaving: (value: boolean) => void;
}) {
  const t = useTranslations("timezone");
  const format = useFormatter();
  const client = useQueryClient();
  const { timeZones } = useSDK();
  const recover = useSessionRecovery();
  const [catalog, setCatalog] = useState<TimeZoneCatalog>();
  const [failed, setFailed] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(initial);

  useEffect(() => {
    const controller = new AbortController();

    void timeZones
      .catalog({ signal: controller.signal })
      .then(unwrapSdkResult)
      .then(
        (result) => {
          if (!controller.signal.aborted) {
            setCatalog(result);
          }
        },
        (error: unknown) => {
          if (!controller.signal.aborted && !recover(error)) {
            setFailed(true);
          }
        },
      );

    return () => controller.abort();
  }, [attempt, timeZones, recover]);

  const needle = search.trim().toLowerCase().replaceAll("_", " ");

  const options = (catalog?.timezones ?? []).filter((entry) =>
    (entry.id + " UTC" + entry.offset).toLowerCase().replaceAll("_", " ").includes(needle),
  );

  const choice = catalog?.timezones.find((entry) => entry.id === selected);
  const items = options.map((entry) => ({ value: entry.id, label: entry.id + " (UTC" + entry.offset + ")" }));

  async function save() {
    if (saving || !choice) {
      return;
    }
    setSaving(true);
    setSaveFailed(false);
    try {
      await client.cancelQueries({ queryKey: timeZonePreferenceKey });
      const saved = unwrapSdkResult(await timeZones.setPreference({ timeZone: selected }));
      await client.cancelQueries({ queryKey: timeZonePreferenceKey });
      client.setQueryData(timeZonePreferenceKey, saved);
      onClose();
    } catch (error) {
      if (!recover(error)) {
        setSaveFailed(true);
      }
    } finally {
      setSaving(false);
    }
  }

  const offsetParts = choice?.offset.slice(1).split(":").map(Number) ?? [];

  const offsetSeconds =
    ((offsetParts[0] ?? 0) * 3600 + (offsetParts[1] ?? 0) * 60 + (offsetParts[2] ?? 0)) *
    (choice?.offset.startsWith("-") ? -1 : 1);

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t("choose")}</DialogTitle>
        <DialogDescription>{t("search")}</DialogDescription>
      </DialogHeader>
      <FormInput
        aria-label={t("search")}
        placeholder={t("search")}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        disabled={!catalog || saving}
      />
      {!catalog && !failed && <p role="status">{t("loading")}</p>}
      {failed && (
        <div role="alert">
          <p>{t("failed")}</p>
          <Button
            variant="outline"
            onClick={() => {
              setFailed(false);
              setAttempt((value) => value + 1);
            }}
          >
            {t("retry")}
          </Button>
        </div>
      )}
      {catalog && (
        <>
          <Select
            items={items}
            value={selected}
            disabled={saving || items.length === 0}
            onValueChange={(value) => {
              if (value) {
                setSelected(value);
              }
            }}
          >
            <FormSelectTrigger aria-label={t("label")}>
              <SelectValue>{choice ? choice.id + " (UTC" + choice.offset + ")" : t("choose")}</SelectValue>
            </FormSelectTrigger>
            <SelectContent>
              {items.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {items.length === 0 && <p className="text-sm text-muted-foreground">{t("empty")}</p>}
          {choice && (
            <p className="text-sm text-muted-foreground">
              {t("preview")}:{" "}
              {format.dateTime(new Date(Date.parse(catalog.referenceInstant) + offsetSeconds * 1000), {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: "UTC",
              })}{" "}
              (UTC{choice.offset})
            </p>
          )}
        </>
      )}
      {saveFailed && (
        <p role="alert" className="text-sm text-destructive">
          {t("saveFailed")}
        </p>
      )}
      <DialogFooter>
        <Button variant="outline" disabled={saving} onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button disabled={saving || !choice || selected === initial} onClick={() => void save()}>
          {saving ? t("loading") : t("save")}
        </Button>
      </DialogFooter>
    </>
  );
}

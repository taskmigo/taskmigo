"use client";

import { useQuery } from "@tanstack/react-query";
import { FormInput, FormSelectTrigger } from "@taskmigo/ui/Form";
import { Label } from "@taskmigo/ui/Label";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { ZonedInstant } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";

import { unresolvedInstant } from "./ticket-form-values";

/** The form pins its zone and preserves the exact original instant until the user edits it. */
export function DateTimeField({
  name,
  label,
  original,
  initial,
  zone,
  required,
  disabled,
}: {
  name: string;
  label: string;
  original?: string | undefined;
  initial?: ZonedInstant | undefined;
  zone: string;
  required: boolean;
  disabled: boolean;
}) {
  const t = useTranslations("timezone");
  const { timeZones } = useSDK();
  const [pinnedZone] = useState(zone);
  const [draft, setDraft] = useState(initial?.localTime.replace(/(\.\d{3})\d+$/, "$1") ?? "");
  const [edited, setEdited] = useState(false);
  const [offset, setOffset] = useState("");

  const resolution = useQuery({
    queryKey: ["timezone", "local", pinnedZone, draft],
    enabled: edited && !!draft,
    gcTime: 0,
    queryFn: async ({ signal }) =>
      unwrapSdkResult(await timeZones.convert({ timeZone: pinnedZone, localTimes: [draft] }, { signal })),
  });

  const occurrences = resolution.data?.localTimes[0]?.occurrences ?? [];
  const occurrence = occurrences.length === 1 ? occurrences[0] : occurrences.find((item) => item.offset === offset);
  const value = edited ? (draft ? (occurrence?.instant ?? unresolvedInstant) : "") : (original ?? "");
  const currentOffset = edited ? occurrence?.offset : initial?.offset;

  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={name}>{label}</Label>
      <FormInput
        id={name}
        type="datetime-local"
        step="any"
        value={draft}
        required={required}
        disabled={disabled}
        onChange={(event) => {
          setDraft(event.target.value);
          setEdited(true);
          setOffset("");
        }}
      />
      <input type="hidden" name={name} value={value} />
      <p className="text-sm text-muted-foreground">
        {pinnedZone}
        {currentOffset && " (UTC" + currentOffset + ")"}
      </p>
      {edited && !!draft && resolution.isPending && <p role="status">{t("loading")}</p>}
      {edited && !!draft && resolution.isError && (
        <p role="alert" className="text-sm text-destructive">
          {t("resolveFailed")}
        </p>
      )}
      {edited && !!draft && resolution.isSuccess && occurrences.length === 0 && (
        <p role="alert" className="text-sm text-destructive">
          {t("gap")}
        </p>
      )}
      {edited && occurrences.length > 1 && (
        <div className="space-y-2">
          <Label htmlFor={name + ":offset"}>{t("overlap")}</Label>
          <Select
            value={offset}
            items={occurrences.map((item) => ({ value: item.offset, label: "UTC" + item.offset }))}
            onValueChange={(next) => setOffset(next ?? "")}
            disabled={disabled}
          >
            <FormSelectTrigger id={name + ":offset"}>
              <SelectValue placeholder={t("overlap")} />
            </FormSelectTrigger>
            <SelectContent>
              {occurrences.map((item) => (
                <SelectItem key={item.offset} value={item.offset}>
                  UTC{item.offset}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
    </div>
  );
}

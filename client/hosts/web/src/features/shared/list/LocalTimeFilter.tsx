"use client";

import { useQuery } from "@tanstack/react-query";
import type { LanguageField } from "@taskmigo/protocol";
import { Button } from "@taskmigo/ui/Button";
import { FormInput, FormSelectTrigger } from "@taskmigo/ui/Form";
import { Select, SelectContent, SelectItem, SelectValue } from "@taskmigo/ui/Select";
import { Label } from "@taskmigo/ui/Label";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useSDK } from "@taskmigo/sdk-react";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useTimeZonePreference } from "#/features/shared/timezone/UseTimezone.tsx";

/** Insert explicit instant expressions so applied filters cannot change meaning when preferences change. */
export function LocalTimeFilter({
  fields,
  onInsert,
}: {
  fields: LanguageField[];
  onInsert: (expression: string) => void;
}) {
  const t = useTranslations("timezone");

  const candidates = fields.filter(
    (field) => field.valueType === "INSTANT" && field.operators.includes(">=") && field.operators.includes("<"),
  );

  const [open, setOpen] = useState(false);
  const preference = useTimeZonePreference();
  if (candidates.length === 0) {
    return;
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={!preference.data}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
      >
        {t("filter")}
      </Button>
      {open && preference.data && (
        <LocalTimeFilterDraft
          fields={candidates}
          zone={preference.data.effectiveTimeZone}
          onInsert={(expression) => {
            onInsert(expression);
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

function LocalTimeFilterDraft({
  fields,
  zone,
  onInsert,
}: {
  fields: LanguageField[];
  zone: string;
  onInsert: (expression: string) => void;
}) {
  const t = useTranslations("timezone");
  const { timeZones } = useSDK();
  const [pinnedZone] = useState(zone);
  const [field, setField] = useState(fields[0]?.reference ?? "");
  const [mode, setMode] = useState("day");
  const [value, setValue] = useState("");
  const [offset, setOffset] = useState("");
  const [operator, setOperator] = useState(">=");

  const resolved = useQuery({
    queryKey: ["timezone", "filter", pinnedZone, mode, value],
    enabled: !!value,
    gcTime: 0,
    queryFn: async ({ signal }) =>
      unwrapSdkResult(
        await timeZones.convert(
          { timeZone: pinnedZone, ...(mode === "day" ? { dates: [value] } : { localTimes: [value] }) },
          { signal },
        ),
      ),
  });

  const day = resolved.data?.dates[0];
  const occurrences = resolved.data?.localTimes[0]?.occurrences ?? [];
  const occurrence = occurrences.length === 1 ? occurrences[0] : occurrences.find((item) => item.offset === offset);
  const selected = fields.find((item) => item.reference === field);

  let expression: string | undefined;
  if (selected && mode === "day" && day) {
    expression = localDayExpression(field, day);
  } else if (selected && mode === "instant" && occurrence && selected.operators.includes(operator)) {
    expression = field + " " + operator + " " + JSON.stringify(occurrence.instant);
  }

  const operators = (selected?.operators ?? []).filter((item) => ["==", "!=", ">=", "<=", ">", "<"].includes(item));

  return (
    <div className="space-y-2 rounded-md border p-3">
      <p className="text-sm text-muted-foreground">{pinnedZone}</p>
      <Label htmlFor="timezone-filter-field">{t("field")}</Label>
      <Select
        items={fields.map((item) => ({ value: item.reference, label: item.path }))}
        value={field}
        onValueChange={(next) => setField(next ?? "")}
      >
        <FormSelectTrigger id="timezone-filter-field">
          <SelectValue />
        </FormSelectTrigger>
        <SelectContent>
          {fields.map((item) => (
            <SelectItem key={item.reference} value={item.reference}>
              {item.path}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        items={[
          { value: "day", label: t("day") },
          { value: "instant", label: t("instant") },
        ]}
        value={mode}
        onValueChange={(next) => {
          setMode(next ?? "day");
          setValue("");
          setOffset("");
        }}
      >
        <FormSelectTrigger aria-label={t("filter")}>
          <SelectValue />
        </FormSelectTrigger>
        <SelectContent>
          <SelectItem value="day">{t("day")}</SelectItem>
          <SelectItem value="instant">{t("instant")}</SelectItem>
        </SelectContent>
      </Select>
      {mode === "instant" && (
        <Select
          items={operators.map((item) => ({ value: item, label: item }))}
          value={operator}
          onValueChange={(next) => setOperator(next ?? ">=")}
        >
          <FormSelectTrigger aria-label={t("operator")}>
            <SelectValue />
          </FormSelectTrigger>
          <SelectContent>
            {operators.map((item) => (
              <SelectItem key={item} value={item}>
                {item}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      <FormInput
        aria-label={mode === "day" ? t("day") : t("instant")}
        type={mode === "day" ? "date" : "datetime-local"}
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          setOffset("");
        }}
      />
      {value && resolved.isError && (
        <p role="alert" className="text-sm text-destructive">
          {t("resolveFailed")}
        </p>
      )}
      {value && resolved.isPending && <p role="status">{t("loading")}</p>}
      {mode === "instant" && resolved.isSuccess && occurrences.length === 0 && (
        <p role="alert" className="text-sm text-destructive">
          {t("gap")}
        </p>
      )}
      {mode === "instant" && occurrences.length > 1 && (
        <Select
          value={offset}
          items={occurrences.map((item) => ({ value: item.offset, label: "UTC" + item.offset }))}
          onValueChange={(next) => setOffset(next ?? "")}
        >
          <FormSelectTrigger aria-label={t("overlap")}>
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
      )}
      {day && mode === "day" && (
        <p className="text-sm text-muted-foreground">
          (UTC{day.startOffset}
          {day.startOffset !== day.endOffset && " → UTC" + day.endOffset})
        </p>
      )}
      {occurrence && mode === "instant" && <p className="text-sm text-muted-foreground">(UTC{occurrence.offset})</p>}
      <Button
        type="button"
        size="sm"
        disabled={!expression}
        onClick={() => {
          if (expression) {
            onInsert(expression);
          }
        }}
      >
        {t("insert")}
      </Button>
    </div>
  );
}

function localDayExpression(field: string, day: { start: string; endExclusive: string }) {
  return (
    "(" + field + " >= " + JSON.stringify(day.start) + " && " + field + " < " + JSON.stringify(day.endExclusive) + ")"
  );
}

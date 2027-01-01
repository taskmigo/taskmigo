"use client";

import { FormInput } from "@taskmigo/ui/Form";
import { Button } from "@taskmigo/ui/Button";
import { Label } from "@taskmigo/ui/Label";
import { ToggleGroup, ToggleGroupItem } from "@taskmigo/ui/ToggleGroup";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { use, useId, useRef, useState } from "react";
import { Instant } from "./Instant.tsx";
import {
  choicesOf,
  enterLocal,
  entryText,
  halfTyped,
  isInstant,
  latestInstant,
  readLocal,
  sameEntry,
  type DateTimeEntry,
} from "./local-date-time.ts";
import { offsetAt, offsetText, type TimeZoneRules } from "@taskmigo/foundation/time-zone";
import { FormTimeZoneContext, useInstantText } from "./use-time-zone.ts";

interface DateTimeInputProperties {
  label: string;
  value: DateTimeEntry;
  onChange: (value: DateTimeEntry) => void;
  required?: boolean;
  disabled?: boolean;
  /** The first and last instant that is accepted. */
  minimum?: string | undefined;
  maximum?: string | undefined;
  /** The element that says why the form refused the value. */
  errorId?: string | undefined;
}

/** A date and time in the time zone of the form around it, which also says which time zone that is. */
export function DateTimeInput(properties: DateTimeInputProperties) {
  const t = useTranslations("timeZone.entry");
  const zone = use(FormTimeZoneContext);
  const { label, value } = properties;
  if (!zone) {
    throw new Error("A date and time field needs the time zone of its form.");
  }
  if (zone.rules) {
    return <Entry {...properties} rules={zone.rules} />;
  }

  return (
    <div role="group" aria-label={label} className="min-w-0 space-y-2">
      <p className="text-sm leading-none font-medium">{label}</p>
      <p className="text-sm break-words">{isInstant(value) ? <Instant at={value} precise="auto" /> : "—"}</p>
      <p className="text-xs text-muted-foreground">{t(zone.state === "loading" ? "loading" : "locked")}</p>
    </div>
  );
}

function Entry({
  label,
  value,
  onChange,
  required,
  disabled,
  minimum,
  maximum,
  errorId,
  rules,
}: DateTimeInputProperties & { rules: TimeZoneRules }) {
  const t = useTranslations("timeZone.entry");
  const now = useNow();
  const id = useId();
  const dateInput = useRef<HTMLInputElement>(null);
  const timeInput = useRef<HTMLInputElement>(null);
  const [left, setLeft] = useState(Boolean(value) && !isInstant(value));
  const [typed, setTyped] = useState({ entry: value, text: entryText(rules, value), chosen: "", rules });
  // Other text for the same moment, such as without its zero seconds, would move the keys to another part of the input.
  const sameZone = typed.rules === rules;

  const [date = "", time = ""] = (
    sameEntry(typed.entry, value) && (sameZone || !isInstant(value)) ? typed.text : entryText(rules, value)
  ).split("T");

  const meaning = value ? readLocal(rules, date + "T" + time) : undefined;
  const choices = choicesOf(rules, value);
  const settled = isInstant(value);

  /** What is left when both inputs report nothing: a browser does not report a value of which only a part is typed. */
  const rest = () => ([dateInput, timeInput].some(({ current }) => current?.validity.badInput) ? halfTyped : "");

  // Also while typing, because Escape can close the form around the input before it loses the focus.
  const settle = () => {
    if ((!value || value === halfTyped) && value !== rest()) {
      onChange(rest());
    }
  };

  const enter = (nextDate: string, nextTime: string) => {
    let chosen = sameZone ? typed.chosen : "";
    if (settled && choices.length > 0) {
      chosen = value;
    }
    const entry = enterLocal(rules, chosen, nextDate, nextTime) || rest();
    setTyped({ entry, text: nextDate + "T" + nextTime, chosen, rules });
    onChange(entry);
  };

  // Half of a value is no mistake while the other half is still to come.
  const outside =
    settled &&
    ((minimum && Date.parse(value) < Date.parse(minimum) && "early") ||
      (Date.parse(value) > Date.parse(maximum ?? latestInstant) && "late"));

  const needsConfirmation = Boolean(value && !settled && meaning?.kind === "instant");

  const problem =
    meaning?.kind === "skipped" || (meaning?.kind === "incomplete" && left) || needsConfirmation || outside;

  const invalid = Boolean(problem || errorId) || undefined;

  const described = [
    id + "zone",
    ...(minimum || maximum ? [id + "limits"] : []),
    ...(problem ? [id + "problem"] : []),
    ...(errorId ? [errorId] : []),
  ].join(" ");

  const input = { disabled, "aria-invalid": invalid, "aria-describedby": described };

  return (
    <div
      role="group"
      aria-labelledby={id + "label"}
      className="min-w-0 space-y-2"
      onBlur={(event) => {
        setLeft(left || !event.currentTarget.contains(event.relatedTarget));
        settle();
      }}
      onKeyUp={settle}
    >
      <Label id={id + "label"} htmlFor={id}>
        {label}
      </Label>
      <div className="flex flex-wrap gap-2">
        <FormInput
          {...input}
          ref={dateInput}
          id={id}
          type="date"
          // Each needs the other. WebKit starts over when this changes for the input that is being typed in.
          required={required || Boolean(time)}
          // Browsers accept six digits for the year without a limit.
          max="9999-12-31"
          aria-label={t("date", { label })}
          className="min-w-36 flex-3"
          value={date}
          onChange={(event) => enter(event.target.value, time)}
        />
        <FormInput
          {...input}
          ref={timeInput}
          type="time"
          required={required || Boolean(date)}
          step="any"
          aria-label={t("time", { label })}
          className="min-w-28 flex-2"
          value={time}
          onChange={(event) => enter(date, event.target.value)}
        />
      </div>
      <p id={id + "zone"} className="text-xs break-words text-muted-foreground">
        {rules.name}
        {(settled || !value) && <> ({offsetText(offsetAt(rules, settled ? new Date(value) : now))})</>}
      </p>
      {(minimum || maximum) && (
        <p id={id + "limits"} className="text-xs break-words text-muted-foreground">
          <Limits minimum={minimum} maximum={maximum} />
        </p>
      )}
      {problem && (
        <p id={id + "problem"} role="alert" className="text-sm text-destructive">
          {meaning?.kind === "skipped" && <Skipped from={meaning.from} to={meaning.to} />}
          {meaning?.kind === "incomplete" && t("incomplete")}
          {needsConfirmation && t("confirmAfterZoneChange")}
          {outside && t(outside)}
        </p>
      )}
      {needsConfirmation && meaning?.kind === "instant" && (
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          onClick={() => {
            onChange(meaning.at);
            timeInput.current?.focus();
          }}
        >
          {t("confirmTime")}
        </Button>
      )}
      {choices.length > 0 && (
        <div className="space-y-1.5">
          <p id={id + "choices"} role="status" className={settled ? "text-xs text-muted-foreground" : "text-sm"}>
            {t("repeated")}
          </p>
          <ToggleGroup
            aria-labelledby={`${id}label ${id}choices`}
            value={settled ? offsetText(offsetAt(rules, new Date(value))) : ""}
            disabled={disabled}
            onValueChange={(chosen) => {
              const choice = choices.find(({ offset }) => offsetText(offset) === chosen);
              if (choice) {
                onChange(choice.at);
              }
            }}
          >
            {choices.map(({ offset }) => (
              <ToggleGroupItem key={offset} value={offsetText(offset)}>
                {offsetText(offset)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      )}
    </div>
  );
}

function Limits({ minimum, maximum }: { minimum: string | undefined; maximum: string | undefined }) {
  const t = useTranslations("timeZone.entry");
  const text = useInstantText("auto");
  if (minimum && maximum) {
    return t("between", { minimum: text(minimum), maximum: text(maximum) });
  }

  return minimum ? t("atLeast", { minimum: text(minimum) }) : maximum && t("atMost", { maximum: text(maximum) });
}

/** Names the jump of the clocks, with its dates only when it leaves out a whole day. */
function Skipped({ from, to }: { from: Date; to: Date }) {
  const t = useTranslations("timeZone.entry");
  const format = useFormatter();
  const sameDay = from.toISOString().slice(0, 10) === to.toISOString().slice(0, 10);

  const text = (local: Date) =>
    format.dateTime(local, {
      ...(!sameDay && { year: "numeric", month: "short", day: "numeric" }),
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone: "UTC",
    });

  return t("skipped", { from: text(from), to: text(to) });
}

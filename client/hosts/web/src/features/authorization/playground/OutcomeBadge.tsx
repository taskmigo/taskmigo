import { Badge } from "@taskmigo/ui/Badge";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { StatementRow } from "./result-view.ts";

const tones = {
  good: "bg-x-success/10 text-x-success",
  bad: "bg-destructive/10 text-destructive",
  neutral: "bg-muted text-muted-foreground",
};

/** A Statement on a list shows or hides the objects that match its condition. */
const meaning = ({ effect, outcome }: Pick<StatementRow, "effect" | "outcome">) =>
  outcome === "FILTERS" ? (effect === "ALLOW" ? "SHOWS" : "HIDES") : outcome;

const outcomeTones: Partial<Record<ReturnType<typeof meaning>, keyof typeof tones>> = {
  ALLOWS: "good",
  SHOWS: "good",
  HIDES: "bad",
  DENIES: "bad",
  FAILS: "bad",
};

export function ToneBadge({ tone, children }: { tone: keyof typeof tones; children: ReactNode }) {
  return (
    <Badge variant="secondary" className={"rounded-md " + tones[tone]}>
      {children}
    </Badge>
  );
}

export function DecisionBadge({ allowed }: { allowed: boolean }) {
  const t = useTranslations("statementPlayground.decision");

  return <ToneBadge tone={allowed ? "good" : "bad"}>{t(allowed ? "allowed" : "denied")}</ToneBadge>;
}

export function EffectBadge({ effect }: { effect: StatementRow["effect"] }) {
  return <ToneBadge tone={effect === "ALLOW" ? "good" : "bad"}>{effect === "ALLOW" ? "Allow" : "Deny"}</ToneBadge>;
}

export function OutcomeBadge(statement: Pick<StatementRow, "effect" | "outcome">) {
  const t = useTranslations("statementPlayground.outcome");
  const outcome = meaning(statement);

  return <ToneBadge tone={outcomeTones[outcome] ?? "neutral"}>{t(outcome)}</ToneBadge>;
}

/** Marks a Statement that made the decision. */
export function DecidesBadge({ effect, outcome }: Pick<StatementRow, "effect" | "outcome">) {
  const t = useTranslations("statementPlayground");
  const allows = effect === "ALLOW" && outcome === "ALLOWS";

  return (
    <Badge
      variant="outline"
      className={"rounded-md " + (allows ? "border-x-success text-x-success" : "border-destructive text-destructive")}
    >
      {t("decides")}
    </Badge>
  );
}

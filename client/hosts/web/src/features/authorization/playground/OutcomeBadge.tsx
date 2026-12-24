import { Badge } from "@taskmigo/ui/Badge";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { StatementRow } from "./result-view.ts";

const tones = {
  good: "bg-x-success/10 text-x-success",
  bad: "bg-destructive/10 text-destructive",
  neutral: "bg-muted text-muted-foreground",
};

const outcomeTones = { ALLOWS: "good", DENIES: "bad", FAILS: "bad", DOES_NOT_MATCH: "neutral" } as const;

function ToneBadge({ tone, children }: { tone: keyof typeof tones; children: ReactNode }) {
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

export function OutcomeBadge({ outcome }: { outcome: StatementRow["outcome"] }) {
  const t = useTranslations("statementPlayground.outcome");

  return <ToneBadge tone={outcomeTones[outcome]}>{t(outcome)}</ToneBadge>;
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

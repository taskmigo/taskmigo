import { Badge } from "@taskmigo/ui/Badge";
import { useTranslations } from "next-intl";
import { ToneBadge, type Tone } from "#/features/shared/access/EffectBadge.tsx";
import type { StatementRow } from "./result-view.ts";

/** A Statement on a list shows or hides the objects that match its condition. */
const meaning = ({ effect, outcome }: Pick<StatementRow, "effect" | "outcome">) =>
  outcome === "FILTERS" ? (effect === "ALLOW" ? "SHOWS" : "HIDES") : outcome;

const outcomeTones: Partial<Record<ReturnType<typeof meaning>, Tone>> = {
  ALLOWS: "good",
  SHOWS: "good",
  HIDES: "bad",
  DENIES: "bad",
  FAILS: "bad",
};

export function DecisionBadge({ allowed }: { allowed: boolean }) {
  const t = useTranslations("statementPlayground.decision");

  return <ToneBadge tone={allowed ? "good" : "bad"}>{t(allowed ? "allowed" : "denied")}</ToneBadge>;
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

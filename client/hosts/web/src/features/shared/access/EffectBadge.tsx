import { Badge } from "@taskmigo/ui/Badge";
import type { ReactNode } from "react";

const tones = {
  good: "bg-x-success/10 text-x-success",
  bad: "bg-destructive/10 text-destructive",
  neutral: "bg-muted text-muted-foreground",
};

export type Tone = keyof typeof tones;

export function ToneBadge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <Badge variant="secondary" className={"rounded-md " + tones[tone]}>
      {children}
    </Badge>
  );
}

/** Whether a Statement allows or denies. */
export function EffectBadge({ effect }: { effect: string }) {
  return <ToneBadge tone={effect === "ALLOW" ? "good" : "bad"}>{effect === "ALLOW" ? "Allow" : "Deny"}</ToneBadge>;
}

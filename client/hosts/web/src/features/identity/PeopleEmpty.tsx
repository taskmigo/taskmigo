"use client";

import { Users, type LucideIcon } from "lucide-react";
import { Button } from "@taskmigo/ui/Button";
import { useTranslations } from "next-intl";

const frame = "flex min-h-48 flex-col items-center justify-center gap-3 rounded-lg border p-8 text-center";

/** A later page that no longer has rows, for example after a deletion. */
export function EmptyPage({
  icon: Icon = Users,
  description,
  onPrevious,
  onFirst,
}: {
  icon?: LucideIcon;
  /** Replaces the default copy, which speaks of people. */
  description?: string;
  onPrevious: () => void;
  onFirst: () => void;
}) {
  const t = useTranslations("people.empty");

  return (
    <div className={frame}>
      <Icon className="size-9 text-muted-foreground" />
      <h2 className="font-semibold">{t("pageTitle")}</h2>
      <p className="max-w-sm text-sm text-muted-foreground">{description ?? t("pageDescription")}</p>
      <div className="flex gap-2">
        <Button type="button" variant="outline" onClick={onPrevious}>
          {t("previous")}
        </Button>
        <Button type="button" variant="outline" onClick={onFirst}>
          {t("firstPage")}
        </Button>
      </div>
    </div>
  );
}

export function NoMatches({ onClear }: { onClear: () => void }) {
  const t = useTranslations("people.empty");

  return (
    <div className={frame}>
      <Users className="size-9 text-muted-foreground" />
      <h2 className="font-semibold">{t("noMatchesTitle")}</h2>
      <p className="max-w-sm text-sm text-muted-foreground">{t("noMatchesDescription")}</p>
      <Button type="button" variant="outline" onClick={onClear}>
        {t("clearFilters")}
      </Button>
    </div>
  );
}

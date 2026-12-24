"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@taskmigo/ui/Card";
import { linkButtonVariants } from "@taskmigo/ui/Button";
import { ArrowRight, ClipboardList, Settings, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { routes } from "#/routes.ts";
import { isSettingsLink } from "#/app/_layouts/workspace/navigation.ts";
import { useWorkspaceAccess } from "#/app/_layouts/workspace/WorkspaceAccess.tsx";

export function WorkspaceOverview() {
  const t = useTranslations("overview");
  const { links: access, incomplete } = useWorkspaceAccess();

  const cards = [
    {
      title: t("tickets.title"),
      description: t("tickets.description"),
      href: routes.tickets,
      action: t("tickets.action"),
      icon: ClipboardList,
      available: access?.some((item) => item.path === routes.tickets),
    },
    {
      title: t("team.title"),
      description: t("team.description"),
      href: access?.some((item) => item.path === routes.people) ? routes.people : routes.groups,
      action: t("team.action"),
      icon: Users,
      available: access?.some((item) => item.path === routes.people || item.path === routes.groups),
    },
    {
      title: t("settings.title"),
      description: t("settings.description"),
      href: routes.settings,
      action: t("settings.action"),
      icon: Settings,
      available: access?.some((item) => isSettingsLink(item)),
    },
  ];

  return (
    <section className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">{t("heading")}</h1>
        <p className="text-sm text-muted-foreground">{t("subheading")}</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-3" aria-busy={!access}>
        {cards
          .filter((card) => card.available)
          .map((card) => (
            <Card key={card.href} className="gap-4 rounded-lg bg-background shadow-none">
              <CardHeader>
                <span className="mb-3 flex size-11 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                  <card.icon className="size-5" />
                </span>
                <CardTitle>{card.title}</CardTitle>
                <CardDescription>{card.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <Link href={card.href} className={linkButtonVariants("link", "px-0")}>
                  {card.action}
                  <ArrowRight />
                </Link>
              </CardContent>
            </Card>
          ))}
      </div>
      {!access && (
        <p role="status" className="text-sm text-muted-foreground">
          {t("loading")}
        </p>
      )}
      {!incomplete && access?.length === 0 && <p className="text-sm text-muted-foreground">{t("empty")}</p>}
    </section>
  );
}

"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@taskmigo/ui/Card";
import { linkButtonVariants } from "@taskmigo/ui/Button";
import { ArrowRight, ClipboardList, Settings, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { WorkLink } from "#/internal/runtime/organization/WorkLink.tsx";
import { routes } from "#/routes.ts";
import { useDestinations, useWorkspaceScope } from "#/app/_layouts/workspace/use-destinations.ts";

export function WorkspaceOverview() {
  const t = useTranslations("overview");
  const nav = useTranslations("shell.nav");
  const about = useTranslations("settings.descriptions");
  const { scope, items: access, incomplete } = useWorkspaceScope();
  const { items: everywhere } = useDestinations();
  // An Organization without a page for somebody can leave them the pages of the Instance, which are then offered here.
  const reachable = access?.length === 0 ? everywhere : access;

  const teamPages = {
    instance: [routes.people, routes.groups, routes.roles],
    organization: [routes.organizationPeople, routes.organizationGroups, routes.organizationRoles],
    project: [routes.projectMembers],
  }[scope];

  const team = teamPages.find((href) => access?.some((item) => item.href === href));

  const cards = [
    {
      title: t("tickets.title"),
      description: t("tickets.description"),
      href: routes.tickets,
      action: t("tickets.action"),
      icon: ClipboardList,
      available: access?.some((item) => item.href === routes.tickets),
    },
    {
      title: t("team.title"),
      description: t("team.description"),
      href: team ?? teamPages[0]!,
      action: t("team.action"),
      icon: Users,
      available: !!team,
    },
    {
      title: nav(scope === "instance" ? "instanceSettings" : "organizationSettings"),
      description: t(scope === "instance" ? "settings.instanceDescription" : "settings.organizationDescription"),
      href: scope === "instance" ? routes.instanceSettings : routes.organizationSettings,
      action: t("settings.action"),
      icon: Settings,
      available: access?.some((item) => "group" in item),
    },
  ];

  const offered = cards.filter((card) => card.available);
  // Somebody with only a page that none of these leads to still finds it here.

  const shown =
    offered.length > 0
      ? offered
      : (reachable ?? []).map(({ href, label, icon }) => ({
          title: nav(label),
          description: about(label as Parameters<typeof about>[0]),
          href,
          action: nav(label),
          icon,
        }));

  return (
    <section className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">{t("heading")}</h1>
        <p className="text-sm text-muted-foreground">{t("subheading")}</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-3" aria-busy={!access}>
        {shown.map((card) => (
          <Card key={card.href} className="gap-4 rounded-lg bg-background shadow-none">
            <CardHeader>
              <span className="mb-3 flex size-11 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                <card.icon className="size-5" />
              </span>
              <CardTitle>{card.title}</CardTitle>
              <CardDescription>{card.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <WorkLink href={card.href} className={linkButtonVariants("link", "px-0")}>
                {card.action}
                <ArrowRight />
              </WorkLink>
            </CardContent>
          </Card>
        ))}
      </div>
      {!access && (
        <p role="status" className="text-sm text-muted-foreground">
          {t("loading")}
        </p>
      )}
      {!incomplete && reachable?.length === 0 && <p className="text-sm text-muted-foreground">{t("empty")}</p>}
    </section>
  );
}

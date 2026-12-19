"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@taskmigo/ui/Card";
import { linkButtonVariants } from "@taskmigo/ui/Button";
import { ArrowRight, ClipboardList, Settings, Users } from "lucide-react";
import Link from "next/link";
import { routes } from "#/routes.ts";
import { useWorkspaceAccess } from "#/app/_layouts/workspace/WorkspaceShell.tsx";

export function WorkspaceOverview() {
  const access = useWorkspaceAccess();

  const cards = [
    {
      title: "Tickets",
      description: "Find, create and track tickets across your workspace.",
      href: routes.tickets,
      action: "Browse tickets",
      icon: ClipboardList,
      available: access?.some((item) => item.href === routes.tickets),
    },
    {
      title: "Team",
      description: "Find people and understand how your team is organized.",
      href: access?.some((item) => item.href === routes.people) ? routes.people : routes.groups,
      action: "Explore team",
      icon: Users,
      available: access?.some((item) => item.href === routes.people || item.href === routes.groups),
    },
    {
      title: "Workspace settings",
      description: "Configure ticket types, fields, access and application settings.",
      href: routes.settings,
      action: "Open settings",
      icon: Settings,
      available: access?.some((item) => "group" in item),
    },
  ];

  return (
    <section className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Your workspace</h1>
        <p className="text-sm text-muted-foreground">Everything you need to move work forward.</p>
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
          Loading workspace…
        </p>
      )}
      {access?.length === 0 && (
        <p className="text-sm text-muted-foreground">No workspace resources are available to your account.</p>
      )}
    </section>
  );
}

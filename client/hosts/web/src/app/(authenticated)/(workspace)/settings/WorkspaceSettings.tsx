"use client";

import { linkButtonVariants } from "@taskmigo/ui/Button";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { routes } from "#/routes.ts";
import { useWorkspaceAccess } from "#/app/_layouts/workspace/WorkspaceShell.tsx";

const descriptions: Record<string, string> = {
  [routes.ticketTypes]: "Define the kinds of tickets your team tracks. Manage templates within each type.",
  [routes.ticketFields]: "Configure reusable fields for ticket templates.",
  [routes.roles]: "Manage access granted through roles.",
  [routes.accessRules]: "Manage authorization statements and permissions.",
  [routes.configuration]: "Manage application settings.",
  [routes.userAuditLogs]: "Inspect user change history.",
};

export function WorkspaceSettings() {
  const access = useWorkspaceAccess();
  const groups = ["Ticket management", "People & access", "System"] as const;

  return (
    <section className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">Configure Taskmigo to fit the way your team works.</p>
      </div>
      {!access && <p role="status">Loading settings…</p>}
      {access?.every((item) => !("group" in item)) && (
        <p className="text-sm text-muted-foreground">No settings are available to your account.</p>
      )}
      {groups.map((group) => {
        const items = access?.filter((item) => "group" in item && item.group === group) ?? [];

        return (
          items.length > 0 && (
            <section key={group} className="space-y-3">
              <h2 className="text-lg font-semibold">{group}</h2>
              <div className="divide-y rounded-lg border">
                {items.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={linkButtonVariants(
                      "ghost",
                      "min-h-19 w-full justify-start gap-4 rounded-none px-4 py-4 whitespace-normal",
                    )}
                  >
                    <item.icon className="size-5 text-muted-foreground" />
                    <span className="flex-1 space-y-1 text-left">
                      <span className="block font-semibold">{item.title}</span>
                      <span className="block font-normal text-muted-foreground">{descriptions[item.href]}</span>
                    </span>
                    <ChevronRight />
                  </Link>
                ))}
              </div>
            </section>
          )
        );
      })}
    </section>
  );
}

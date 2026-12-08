"use client";

import { Button } from "@taskmigo/ui";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { routes } from "@/routes";
import { useWorkspaceAccess } from "./workspace-shell";

const descriptions: Record<string, string> = {
  [routes.workTypes]: "Define the kinds of work your team tracks. Manage templates within each type.",
  [routes.workFields]: "Configure reusable fields for work item templates.",
  [routes.roles]: "Manage access granted through roles.",
  [routes.accessRules]: "Manage authorization statements and permissions.",
  [routes.configuration]: "Manage application settings.",
  [routes.userAuditLogs]: "Inspect user change history.",
};

export function WorkspaceSettings() {
  const access = useWorkspaceAccess();
  const groups = ["Work management", "People & access", "System"] as const;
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
                  <Button
                    key={item.href}
                    asChild
                    variant="ghost"
                    className="min-h-19 w-full justify-start gap-4 rounded-none px-4 py-4 whitespace-normal"
                  >
                    <Link href={item.href}>
                      <item.icon className="size-5 text-muted-foreground" />
                      <span className="flex-1 space-y-1 text-left">
                        <span className="block font-semibold">{item.title}</span>
                        <span className="block font-normal text-muted-foreground">{descriptions[item.href]}</span>
                      </span>
                      <ChevronRight />
                    </Link>
                  </Button>
                ))}
              </div>
            </section>
          )
        );
      })}
    </section>
  );
}

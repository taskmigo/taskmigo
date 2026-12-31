"use client";

import { linkButtonVariants } from "@taskmigo/ui/Button";
import { ChevronRight } from "lucide-react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Alert, AlertTitle } from "@taskmigo/ui/Alert";
import { scopeOf } from "#/internal/runtime/organization/work-organization.ts";
import { WorkLink } from "#/internal/runtime/organization/WorkLink.tsx";
import type { SettingsDestination } from "#/app/_layouts/workspace/navigation.ts";
import { unknownOrganizationId, useOrganizationSelection } from "#/app/_layouts/workspace/OrganizationProvider.tsx";
import { useWorkspaceScope } from "#/app/_layouts/workspace/use-destinations.ts";

export function WorkspaceSettings() {
  const t = useTranslations("settings");
  const nav = useTranslations("shell.nav");
  const { scope, items: access, incomplete } = useWorkspaceScope();
  const { id, selected, selectedProject } = useOrganizationSelection();
  const inAddress = scopeOf(usePathname());
  const uiAccess = useTranslations("uiAccess");
  const groups = ["ticketManagement", "organizationAccess", "peopleAccess", "system"] as const;

  // The scope falls back to the Organization for somebody without any page of the Instance, whose settings are refused.
  const withoutInstance = inAddress === "instance" && scope !== "instance" && !!access && !incomplete;

  // The User cannot open what the address names, or it does not exist.
  const unknown =
    (inAddress === "organization" && id === unknownOrganizationId) ||
    (inAddress === "project" && !selectedProject && !!access && !incomplete);

  const owner = scope === "project" ? selectedProject : selected;

  if (withoutInstance || unknown) {
    return (
      <Alert>
        <AlertTitle>{uiAccess("denied")}</AlertTitle>
      </Alert>
    );
  }

  return (
    <section className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">{t(`${scope}.heading`)}</h1>
        {(scope === "instance" || owner) && (
          <p className="text-sm text-muted-foreground">
            {scope === "instance" ? t("instance.subheading") : t(`${scope}.subheading`, { name: owner?.name ?? "" })}
          </p>
        )}
      </div>
      {!access && <p role="status">{t("loading")}</p>}
      {!incomplete && access?.every((item) => !("group" in item)) && (
        <p className="text-sm text-muted-foreground">{t("empty")}</p>
      )}
      {groups.map((group) => {
        const items =
          access?.filter((item): item is SettingsDestination => "group" in item && item.group === group) ?? [];

        return (
          items.length > 0 && (
            <section key={group} className="space-y-3">
              <h2 className="text-lg font-semibold wrap-anywhere">
                {group === "organizationAccess" && selected
                  ? t("accessIn", { name: selected.name })
                  : t(`groups.${group}`)}
              </h2>
              <div className="divide-y rounded-lg border">
                {items.map((item) => (
                  <WorkLink
                    key={item.href}
                    href={item.href}
                    className={linkButtonVariants(
                      "ghost",
                      "min-h-19 w-full justify-start gap-4 rounded-none px-4 py-4 whitespace-normal",
                    )}
                  >
                    <item.icon className="size-5 text-muted-foreground" />
                    <span className="flex-1 space-y-1 text-left">
                      <span className="block font-semibold">{nav(item.label)}</span>
                      <span className="block font-normal text-muted-foreground">{t(`descriptions.${item.label}`)}</span>
                    </span>
                    <ChevronRight />
                  </WorkLink>
                ))}
              </div>
            </section>
          )
        );
      })}
    </section>
  );
}

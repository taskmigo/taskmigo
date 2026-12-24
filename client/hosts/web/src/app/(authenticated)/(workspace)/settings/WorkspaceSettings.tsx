"use client";

import { linkButtonVariants } from "@taskmigo/ui/Button";
import { ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { isSettingsLink, linkIcon, settingsGroups } from "#/app/_layouts/workspace/navigation.ts";
import { useWorkspaceAccess } from "#/app/_layouts/workspace/WorkspaceAccess.tsx";

export function WorkspaceSettings() {
  const t = useTranslations("settings");
  const { links: access, incomplete } = useWorkspaceAccess();

  return (
    <section className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">{t("heading")}</h1>
        <p className="text-sm text-muted-foreground">{t("subheading")}</p>
      </div>
      {!access && <p role="status">{t("loading")}</p>}
      {!incomplete && access?.every((item) => !isSettingsLink(item)) && (
        <p className="text-sm text-muted-foreground">{t("empty")}</p>
      )}
      {settingsGroups.map((group) => {
        const items = access?.filter((item) => item.group === group) ?? [];

        return (
          items.length > 0 && (
            <section key={group} className="space-y-3">
              <h2 className="text-lg font-semibold">{t(`groups.${group}`)}</h2>
              <div className="divide-y rounded-lg border">
                {items.map((item) => {
                  const Icon = linkIcon(item);

                  return (
                    <Link
                      key={item.path}
                      href={item.path}
                      className={linkButtonVariants(
                        "ghost",
                        "min-h-19 w-full justify-start gap-4 rounded-none px-4 py-4 whitespace-normal",
                      )}
                    >
                      <Icon className="size-5 text-muted-foreground" />
                      <span className="flex-1 space-y-1 text-left">
                        <span className="block font-semibold">{item.label}</span>
                        <span className="block font-normal text-muted-foreground">{item.description}</span>
                      </span>
                      <ChevronRight />
                    </Link>
                  );
                })}
              </div>
            </section>
          )
        );
      })}
    </section>
  );
}

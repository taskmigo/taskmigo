"use client";

import { Button } from "@taskmigo/ui/Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@taskmigo/ui/Dialog";
import type { DialogControl } from "@taskmigo/ui/Dialogs";
import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { AccessEntry } from "./AccessList.tsx";

export interface ProfileChange {
  label: string;
  from: string;
  to: string;
}

export interface AccessChange {
  title: string;
  removed: readonly AccessEntry[];
  added: readonly AccessEntry[];
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{title}</h3>
      {children}
    </section>
  );
}

function Names({ items, tone }: { items: readonly { id: string; displayName: string }[]; tone: "remove" | "add" }) {
  return (
    <ul className="divide-y rounded-lg border px-3">
      {items.map((item) => (
        <li
          key={item.id}
          title={item.displayName}
          className={`flex gap-2 py-1.5 text-sm ${tone === "remove" ? "text-destructive" : ""}`}
        >
          <span aria-hidden="true" className="w-3 shrink-0 font-mono">
            {tone === "remove" ? "−" : "+"}
          </span>
          <span className={`min-w-0 break-words ${tone === "remove" ? "line-through" : ""}`}>{item.displayName}</span>
        </li>
      ))}
    </ul>
  );
}

/** Lists every change a save would make, so the person confirms them before anything is written. */
export function ConfirmPersonChanges({
  name,
  profileTitle,
  profile,
  access,
  lost,
  onConfirm,
  dialog,
}: {
  name: string;
  /** Replaces the default copy, which speaks of a person's profile. */
  profileTitle?: string | undefined;
  profile: readonly ProfileChange[];
  access: readonly AccessChange[];
  lost: readonly { id: string; displayName: string }[];
  /** Saves the changes. The page behind shows a failure, so this never rejects. */
  onConfirm: () => Promise<void>;
  dialog: DialogControl;
}) {
  const t = useTranslations("people.edit");

  return (
    <Dialog {...dialog.root}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-4 overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t("confirmTitle")}</DialogTitle>
          <DialogDescription>{t("confirmDescription", { name })}</DialogDescription>
        </DialogHeader>
        <div className="space-y-5">
          {profile.length > 0 && (
            <Section title={profileTitle ?? t("confirmProfile")}>
              <ul className="divide-y rounded-lg border px-3">
                {profile.map((change) => (
                  <li key={change.label} className="grid gap-x-3 gap-y-0.5 py-2 text-sm sm:grid-cols-[8rem_1fr]">
                    <span className="text-muted-foreground">{change.label}</span>
                    <span className="flex min-w-0 flex-wrap items-center gap-x-2">
                      <span className="break-all text-muted-foreground line-through">{change.from || "—"}</span>
                      <ArrowRight aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
                      <span className="font-medium break-all">{change.to || "—"}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </Section>
          )}
          {access.map((group) =>
            group.removed.length + group.added.length === 0 ? undefined : (
              <Section key={group.title} title={group.title}>
                <div className="space-y-2">
                  {group.removed.length > 0 && <Names items={group.removed} tone="remove" />}
                  {group.added.length > 0 && <Names items={group.added} tone="add" />}
                </div>
              </Section>
            ),
          )}
          {lost.length > 0 && (
            <Section title={t("confirmLost", { count: lost.length })}>
              <div className="max-h-40 overflow-y-auto">
                <Names items={lost} tone="remove" />
              </div>
            </Section>
          )}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={dialog.pending} onClick={() => dialog.close()}>
            {t("keepEditing")}
          </Button>
          <Button
            type="button"
            disabled={dialog.pending}
            onClick={() =>
              void dialog.run(async () => {
                await onConfirm();
                dialog.close();
              })
            }
          >
            {dialog.pending ? t("saving") : t("confirmSave")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

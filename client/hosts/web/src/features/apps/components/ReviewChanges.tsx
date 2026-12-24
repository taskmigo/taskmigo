"use client";

import { Button } from "@taskmigo/ui/Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@taskmigo/ui/Dialog";
import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { Choice } from "./RelationList.tsx";

export interface ValueChange {
  label: string;
  from: string;
  to: string;
}

/** What saving changes in one part of a form. */
export interface ChangeGroup {
  title: string;
  values: readonly ValueChange[];
  removed: readonly Choice[];
  added: readonly Choice[];
}

function ReviewSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{title}</h3>
      {children}
    </section>
  );
}

function Values({ changes }: { changes: readonly ValueChange[] }) {
  return (
    <ul className="divide-y rounded-lg border px-3">
      {changes.map((change) => (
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
  );
}

function Names({ items, tone }: { items: readonly Choice[]; tone: "remove" | "add" }) {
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

/** Lists every change a save would make, so the user confirms them before anything is written. */
export function ReviewChanges({
  open,
  onOpenChange,
  onConfirm,
  pending,
  description,
  groups,
  lost,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  pending: boolean;
  description: string;
  groups: readonly ChangeGroup[];
  /** Inherited entries that no longer have a source after saving. */
  lost: readonly Choice[];
}) {
  const t = useTranslations("components.review");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-4 overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-5">
          {groups.map((group) =>
            group.values.length + group.removed.length + group.added.length === 0 ? undefined : (
              <ReviewSection key={group.title} title={group.title}>
                {group.values.length > 0 && <Values changes={group.values} />}
                {group.removed.length + group.added.length > 0 && (
                  <div className="space-y-2">
                    {group.removed.length > 0 && <Names items={group.removed} tone="remove" />}
                    {group.added.length > 0 && <Names items={group.added} tone="add" />}
                  </div>
                )}
              </ReviewSection>
            ),
          )}
          {lost.length > 0 && (
            <ReviewSection title={t("lost", { count: lost.length })}>
              <div className="max-h-40 overflow-y-auto">
                <Names items={lost} tone="remove" />
              </div>
            </ReviewSection>
          )}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>
            {t("keepEditing")}
          </Button>
          <Button type="button" disabled={pending} onClick={onConfirm}>
            {pending ? t("saving") : t("confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

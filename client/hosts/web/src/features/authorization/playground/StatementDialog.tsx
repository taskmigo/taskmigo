import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@taskmigo/ui/Dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@taskmigo/ui/Table";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { DecidesBadge, EffectBadge, OutcomeBadge } from "./OutcomeBadge.tsx";
import { grantPaths, type GrantPath, type StatementRow } from "./result-view.ts";

function Entry({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd className="mt-1.5">{children}</dd>
    </div>
  );
}

function Grants({ sources }: { sources: StatementRow["sources"] }) {
  const t = useTranslations("statementPlayground.source");
  const name = ({ kind, name: text }: GrantPath["paths"][number][number]) => t(kind, { name: text });

  return (
    <div className="overflow-hidden rounded-md border">
      <Table>
        <TableHeader className="bg-accent">
          <TableRow>
            <TableHead className="pl-3">{t("holder")}</TableHead>
            <TableHead>{t("through")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {grantPaths(sources).map(({ key, holder, paths }) => (
            <TableRow key={key}>
              <TableCell className="pl-3 align-top font-medium whitespace-normal">
                {holder.kind === "user" ? t("user") : t(holder.kind, { name: holder.name })}
              </TableCell>
              <TableCell className="whitespace-normal">
                <ul className="space-y-1.5">
                  {paths.map((path) => {
                    const text = path.map((step) => name(step)).join(" › ");

                    return <li key={text}>{text || t("direct")}</li>;
                  })}
                </ul>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/** What one Statement says, what it decided and where the User has it from. */
export function StatementDialog({ statement, onClose }: { statement: StatementRow | undefined; onClose: () => void }) {
  const t = useTranslations("statementPlayground");

  return (
    <Dialog open={statement !== undefined} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        {statement && (
          <>
            <DialogHeader className="border-b pr-8 pb-4">
              <DialogTitle className={statement.code ? "font-mono break-all" : undefined}>
                {statement.code ?? t("draftName")}
              </DialogTitle>
              {statement.description && <DialogDescription>{statement.description}</DialogDescription>}
            </DialogHeader>
            <dl className="min-w-0 space-y-5">
              <div className="grid grid-cols-2 gap-x-6">
                <Entry label="Effect">
                  <EffectBadge effect={statement.effect} />
                </Entry>
                <Entry label={t("columns.outcome")}>
                  <span className="flex flex-wrap gap-2">
                    <OutcomeBadge outcome={statement.outcome} />
                    {statement.decides && <DecidesBadge {...statement} />}
                  </span>
                </Entry>
              </div>
              {(statement.error || statement.comparesAbsent) && (
                <Entry label={t("note")}>
                  <p className={statement.error ? "text-sm break-words text-destructive" : "text-sm"}>
                    {statement.error ?? t("comparesAbsent")}
                  </p>
                </Entry>
              )}
              <Entry label={t("condition")}>
                <pre className="rounded-md border bg-card px-3 py-2.5 font-mono text-sm leading-6 break-words whitespace-pre-wrap">
                  {statement.policy}
                </pre>
              </Entry>
              {statement.sources.length > 0 && (
                <Entry label={t("source.title", { count: statement.sources.length })}>
                  <Grants sources={statement.sources} />
                </Entry>
              )}
            </dl>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

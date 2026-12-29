"use client";

import type { ColumnFiltersState, PaginationState, SortingState } from "@tanstack/react-table";
import { createColumnHelper } from "@tanstack/react-table";
import { DataTable, type DataTableFeatures } from "@taskmigo/ui/DataTable";
import { useDialogs } from "@taskmigo/ui/Dialogs";
import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { memo, useCallback, useMemo, useState } from "react";
import { EffectBadge } from "#/features/shared/access/EffectBadge.tsx";
import { DecidesBadge, DecisionBadge, OutcomeBadge } from "./OutcomeBadge.tsx";
import { PlaygroundSection } from "./PlaygroundSection.tsx";
import { runInput } from "./condition-values.ts";
import { readInput } from "./input-document.ts";
import type { InputRun } from "./playground-inputs.ts";
import { statementRows, visibleRows, type StatementRow } from "./result-view.ts";
import { StatementDialog } from "./StatementDialog.tsx";

const columnHelper = createColumnHelper<DataTableFeatures, StatementRow>();
const outcomes = ["DENIES", "ALLOWS", "DOES_NOT_MATCH", "FAILS"] as const;

export function StatementName({ row, onOpen }: { row: StatementRow; onOpen: (row: StatementRow) => void }) {
  const t = useTranslations("statementPlayground");

  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <button
        type="button"
        aria-haspopup="dialog"
        className={`rounded-sm text-left font-medium break-all hover:underline focus-visible:underline ${row.code ? "font-mono text-sm" : ""}`}
        onClick={() => onOpen(row)}
      >
        {row.code ?? t("draftName")}
      </button>
      {row.decides && <DecidesBadge {...row} />}
    </span>
  );
}

/** Why the decision is what it is when the table alone does not show it. */
function useExplanations({ result, draft }: InputRun) {
  const t = useTranslations("statementPlayground.why");
  const note = useTranslations("statementPlayground");
  const decision = result.withDraft ?? result.current;
  const deciding = result.statements.filter((row) => (result.withDraft ? row.decidesWithDraft : row.decidesCurrent));

  const aboutPart = decision?.decidedIn === "UI";
  const noAllow = { REQUEST: "noRequestAllow", OBJECT: "noObjectAllow", UI: "noUiAllow" } as const;

  return [
    decision && !decision.allowed && deciding.length === 0 && t(noAllow[decision.decidedIn]),
    deciding.some(({ comparesAbsent }) => comparesAbsent) && note("comparesAbsent"),
    draft && result.draftReach === "ROLE_NOT_HELD" && t("roleNotHeld"),
    draft && result.draftReach === "OTHER_ACCESS_SCOPE" && t("otherAccessScope"),
    draft && result.draftReach === "TARGET_MISMATCH" && t(aboutPart ? "partMismatch" : "targetMismatch"),
    decision?.allowed && !aboutPart && !result.objectEvaluated && t("actionOnly"),
  ].filter((text) => typeof text === "string");
}

/** The decision of one input and the Statements behind it. */
export const ResultSection = memo(function ResultSection({
  name,
  run,
  stale,
}: {
  name: string;
  run: InputRun;
  stale: boolean;
}) {
  const t = useTranslations("statementPlayground");
  const [filters, setFilters] = useState<ColumnFiltersState>([]);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 });
  const { open } = useDialogs();
  const explanations = useExplanations(run);
  const { current, withDraft } = run.result;

  const openStatement = useCallback(
    (statement: StatementRow) =>
      void open(StatementDialog, {
        statement,
        input: runInput(run),
        users: [run.result.principal, readInput(run.source).madeUpUser].flatMap((user) => user ?? []),
      }),
    [open, run],
  );

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor((row) => row.code ?? "", {
          id: "code",
          header: "Statement",
          meta: { label: "Statement", filter: { kind: "text" } },
          cell: ({ row }) => <StatementName row={row.original} onOpen={openStatement} />,
        }),
        columnHelper.accessor("effect", {
          header: "Effect",
          meta: {
            label: "Effect",
            cellClassName: "w-28",
            filter: {
              kind: "select",
              anyLabel: t("any"),
              options: [
                { value: "ALLOW", label: "Allow" },
                { value: "DENY", label: "Deny" },
              ],
            },
          },
          cell: ({ getValue }) => <EffectBadge effect={getValue()} />,
        }),
        columnHelper.accessor((row) => row.sources.length, {
          id: "sources",
          header: t("columns.sources"),
          meta: { label: t("columns.sources"), cellClassName: "w-28 tabular-nums" },
        }),
        columnHelper.accessor("outcome", {
          header: t("columns.outcome"),
          meta: {
            label: t("columns.outcome"),
            cellClassName: "w-44",
            filter: {
              kind: "select",
              anyLabel: t("any"),
              options: outcomes.map((value) => ({ value, label: t(`outcome.${value}`) })),
            },
          },
          cell: ({ row }) => <OutcomeBadge {...row.original} />,
        }),
        columnHelper.display({
          id: "grantedBy",
          meta: { label: t("columns.grantedBy"), filterOnly: true, filter: { kind: "text" } },
        }),
      ]),
    [t, openStatement],
  );

  const rows = useMemo(() => statementRows(run.result, run.statements, run.draft), [run]);
  const view = visibleRows(rows, { filters, sorting, pagination, draftName: t("draftName") });

  return (
    <PlaygroundSection
      title={t("result", { name })}
      note={stale && t("stale")}
      actions={
        current && (
          <>
            <DecisionBadge allowed={current.allowed} />
            {withDraft && (
              <>
                <ArrowRight aria-label={t("withDraft")} className="size-4" />
                <DecisionBadge allowed={withDraft.allowed} />
              </>
            )}
          </>
        )
      }
    >
      <div className={`space-y-3 ${stale ? "opacity-60" : ""}`}>
        {explanations.map((text) => (
          <p key={text} className="text-sm">
            {text}
          </p>
        ))}
        <DataTable
          columns={columns}
          data={view.page}
          subject={{ plural: t("subject") }}
          state={{ pagination, sorting, columnFilters: filters }}
          rowCount={view.total}
          onPaginationChange={setPagination}
          onSearchChange={(search) => {
            setSorting(search.sorting ?? sorting);
            setFilters(search.columnFilters ?? filters);
          }}
          toolbar={{ defaultSort: { id: "outcome", desc: false, description: t("defaultSort") } }}
          renderCard={({ original: row }) => (
            <div className="space-y-2 px-3 py-3">
              <StatementName row={row} onOpen={openStatement} />
              <div className="flex flex-wrap items-center gap-2">
                <EffectBadge effect={row.effect} />
                <OutcomeBadge {...row} />
              </div>
            </div>
          )}
          empty={<p className="rounded-lg border p-6 text-center text-muted-foreground">{t("noStatements")}</p>}
        />
      </div>
    </PlaygroundSection>
  );
});

"use client";

import { createColumnHelper } from "@tanstack/react-table";
import type { AclLogDetail, AclLogEntry, AclLogStatement } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { Badge } from "@taskmigo/ui/Badge";
import { DataTable, type DataTableFeatures } from "@taskmigo/ui/DataTable";
import { useDialogs } from "@taskmigo/ui/Dialogs";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@taskmigo/ui/Tabs";
import { useTranslations } from "next-intl";
import { useCallback, useId, useMemo, type ReactNode } from "react";
import { useServerList } from "#/features/shared/list/use-server-list.ts";
import { EffectBadge, ToneBadge } from "#/features/shared/access/EffectBadge.tsx";
import { DecisionBadge, OutcomeBadge } from "../playground/OutcomeBadge.tsx";
import { StatementName } from "../playground/ResultSection.tsx";
import { StatementDialog } from "../playground/StatementDialog.tsx";
import type { StatementRow } from "../playground/result-view.ts";
import { conditionInput, sentBody } from "./acl-log-input.ts";

const columnHelper = createColumnHelper<DataTableFeatures, Row>();
const answers = ["DENIES", "ALLOWS", "FAILS", "DOES_NOT_MATCH"] as const;
const reasons = ["ALREADY_REFUSED", "NO_OBJECT", "NO_ACCESS_GIVEN", "OTHER_PATH", "OTHER_METHOD"] as const;

/** The Statements of one stage, all that took part, or those that did not. */
const stages = ["REQUEST", "OBJECT", "DELEGATION"] as const;
type Part = (typeof stages)[number] | "ALL" | "NONE";
type Row = StatementRow & Pick<AclLogStatement["statement"], "scope">;

const mayCall = ({ allowed, decidedIn }: AclLogEntry) => allowed || decidedIn !== "REQUEST";
/** The data was allowed when the access that the request gives was decided after it. */
const mayReach = ({ allowed, decidedIn }: AclLogEntry) => allowed || decidedIn === "DELEGATION";

const statementRow = ({ id, statement, result, error, ...entry }: AclLogStatement): Row => ({
  ...entry,
  id,
  code: statement.code,
  description: statement.description ?? undefined,
  effect: statement.effect,
  policy: statement.policy,
  scope: statement.scope,
  outcome: result,
  error: error ?? undefined,
});

function Condition({ policy }: { policy: string }) {
  return <code className="line-clamp-2 font-mono text-sm break-words whitespace-normal">{policy}</code>;
}

function StatementTable({ detail, part }: { detail: AclLogDetail; part: Part }) {
  const t = useTranslations("statementPlayground");
  const log = useTranslations("aclLog");
  const sdk = useSDK();
  const { id, actorId, actorUsername } = detail.entry;
  const { open } = useDialogs();
  const tookPart = part !== "NONE";
  // A list has no single answer: each Statement shows or hides the objects that match its condition.
  const filters = part === "OBJECT" && detail.object.state === "COLLECTION";
  const answer = tookPart ? t("columns.outcome") : log("reason");

  const list = useServerList(["aclLogs", id, "statements", part], 10, (input, signal) =>
    sdk.aclLogs.statements(
      {
        ...input,
        id,
        tookPart,
        ...(part !== "ALL" && part !== "NONE" && { basic: { ...input.basic, scope: part } }),
      },
      { signal },
    ),
  );

  const openStatement = useCallback(
    (statement: StatementRow) =>
      void open(StatementDialog, {
        statement,
        input: { ...conditionInput(detail), body: sentBody(detail) },
        users: actorUsername ? [{ id: actorId, username: actorUsername }] : [],
      }),
    [open, detail, actorId, actorUsername],
  );

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("code", {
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
        ...(tookPart
          ? []
          : [
              columnHelper.accessor("scope", {
                header: log("step.label"),
                meta: {
                  label: log("step.label"),
                  cellClassName: "w-32",
                  filter: {
                    kind: "select",
                    anyLabel: t("any"),
                    options: stages.map((value) => ({ value, label: log(`step.${value}`) })),
                  },
                },
                cell: ({ getValue }) => log(`step.${getValue()}`),
              }),
            ]),
        ...(filters
          ? [
              columnHelper.accessor("policy", {
                header: t("condition"),
                enableSorting: false,
                meta: { label: t("condition") },
                cell: ({ getValue }) => <Condition policy={getValue()} />,
              }),
            ]
          : []),
        columnHelper.accessor((row) => row.sources.length, {
          id: "sources",
          header: t("columns.sources"),
          enableSorting: false,
          meta: { label: t("columns.sources"), cellClassName: "w-28 tabular-nums" },
        }),
        columnHelper.accessor("outcome", {
          id: "result",
          header: answer,
          meta: {
            label: answer,
            cellClassName: "w-44",
            ...(!filters && {
              filter: {
                kind: "select",
                anyLabel: t("any"),
                options: (tookPart ? answers : reasons).map((value) => ({ value, label: t(`outcome.${value}`) })),
              },
            }),
          },
          cell: ({ row }) => <OutcomeBadge {...row.original} />,
        }),
      ]),
    [t, log, answer, tookPart, filters, openStatement],
  );

  const rows = list.table.data;

  return (
    <DataTable
      {...list.table}
      data={useMemo(() => rows?.map((row) => statementRow(row)), [rows])}
      columns={columns}
      subject={{ plural: t("subject") }}
      toolbar={{ defaultSort: { id: "result", desc: false, description: tookPart ? t("defaultSort") : answer } }}
      renderCard={({ original: row }) => (
        <div className="space-y-2 px-3 py-3">
          <StatementName row={row} onOpen={openStatement} />
          <div className="flex flex-wrap items-center gap-2">
            <EffectBadge effect={row.effect} />
            <OutcomeBadge {...row} />
          </div>
          {filters && <Condition policy={row.policy} />}
        </div>
      )}
      empty={<p className="rounded-lg border p-6 text-center text-muted-foreground">{log("noStatements")}</p>}
    />
  );
}

/** What the data stage came to; the log has no Statements for it unless it judged an object or a list. */
function DataBadge({ entry, object }: AclLogDetail) {
  const t = useTranslations("aclLog.step");

  if (!mayCall(entry)) {
    return <ToneBadge tone="neutral">{t("notReached")}</ToneBadge>;
  }
  if (object.state === "NONE" || object.state === "MISSING") {
    return <ToneBadge tone="neutral">{t(object.state === "NONE" ? "notApplicable" : "missing")}</ToneBadge>;
  }

  return object.state === "COLLECTION" && mayReach(entry) ? (
    <ToneBadge tone="neutral">{t("filters")}</ToneBadge>
  ) : (
    <DecisionBadge allowed={mayReach(entry)} />
  );
}

function Step({
  title,
  badge,
  explanation,
  children,
}: {
  title: string;
  badge: ReactNode;
  explanation?: string | false;
  children?: ReactNode;
}) {
  const id = useId();

  return (
    <section aria-labelledby={id} className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h3 id={id} className="text-base font-semibold">
          {title}
        </h3>
        {badge}
      </div>
      {explanation && <p className="text-sm">{explanation}</p>}
      {children}
    </section>
  );
}

/**
 * The decisions of a request in the order the server takes them: the API call, the data, and the access that the
 * request gives, which only some requests do.
 */
function Steps({ detail }: { detail: AclLogDetail }) {
  const t = useTranslations("aclLog.step");
  const why = useTranslations("statementPlayground.why");
  const { entry, object, statements } = detail;
  const allowedCall = mayCall(entry);
  const unmatched = !entry.allowed && statements.deciding === 0;
  const judged = allowedCall && (object.state === "COLLECTION" || object.state === "FOUND");

  return (
    <div className="space-y-8">
      <Step
        title={`1. ${t("REQUEST")}`}
        badge={<DecisionBadge allowed={allowedCall} />}
        explanation={unmatched && !allowedCall && why("noRequestAllow")}
      >
        {/* A refused call may also be due to an object Statement that cannot be read, so nothing is left out. */}
        <StatementTable detail={detail} part={allowedCall ? "REQUEST" : "ALL"} />
      </Step>
      <Step
        title={`2. ${t("OBJECT")}`}
        badge={<DataBadge {...detail} />}
        explanation={unmatched && entry.decidedIn === "OBJECT" && why("noObjectAllow")}
      >
        {judged && <StatementTable detail={detail} part="OBJECT" />}
      </Step>
      {entry.decidedIn === "DELEGATION" && (
        <Step
          title={`3. ${t("DELEGATION")}`}
          badge={<DecisionBadge allowed={entry.allowed} />}
          explanation={unmatched && why("noDelegationAllow")}
        >
          <StatementTable detail={detail} part="DELEGATION" />
        </Step>
      )}
    </div>
  );
}

/** Every Statement that the actor had, split by whether it took part in the decision. */
/** Every Statement that the actor had, split by whether it took part in the decision. */
export function AclLogStatements({ detail }: { detail: AclLogDetail }) {
  const t = useTranslations("aclLog");
  const { tookPart, didNotTakePart } = detail.statements;

  return (
    <Tabs defaultValue="tookPart">
      <TabsList appearance="segmented" className="w-fit max-w-full overflow-x-auto">
        <TabsTrigger value="tookPart">
          {t("tookPart")} <Badge variant="secondary">{tookPart}</Badge>
        </TabsTrigger>
        <TabsTrigger value="didNotTakePart">
          {t("didNotTakePart")} <Badge variant="secondary">{didNotTakePart}</Badge>
        </TabsTrigger>
      </TabsList>
      <TabsContent value="tookPart" className="pt-4">
        <Steps detail={detail} />
      </TabsContent>
      <TabsContent value="didNotTakePart" className="pt-4">
        <StatementTable detail={detail} part="NONE" />
      </TabsContent>
    </Tabs>
  );
}

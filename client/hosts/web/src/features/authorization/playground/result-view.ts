import type { ColumnFiltersState, PaginationState, SortingState } from "@tanstack/react-table";
import type {
  AclLogStatement,
  PlaygroundDraft,
  PlaygroundResult,
  PlaygroundStatement,
  PlaygroundStatementResult,
  StatementSource,
} from "@taskmigo/protocol";

type Outcome = PlaygroundStatementResult["outcome"];

/** One Statement of a request, stored or draft. */
export interface StatementRow {
  id: string;
  /** Absent for the draft, which has no code yet. */
  code: string | undefined;
  description: string | undefined;
  effect: "ALLOW" | "DENY";
  policy: string;
  /** The ACL log also says why a Statement did not take part. */
  outcome: Outcome | AclLogStatement["result"];
  comparesAbsent: boolean;
  error: string | undefined;
  /** Whether it made the decision, with the draft when there is one. */
  decides: boolean;
  sources: StatementSource[];
}

const draftId = "draft";
const outcomeOrder: StatementRow["outcome"][] = ["FAILS", "DENIES", "ALLOWS", "DOES_NOT_MATCH"];

/** The Statements that cover an input, the deciding ones first. */
export function statementRows(
  result: PlaygroundResult,
  statements: readonly PlaygroundStatement[],
  draft?: PlaygroundDraft,
): StatementRow[] {
  const stored = new Map(statements.map((statement) => [statement.id, statement]));

  return result.statements
    .flatMap((evaluation) => {
      const statement = evaluation.statementId ? stored.get(evaluation.statementId) : undefined;
      if (evaluation.statementId ? !statement : !draft) {
        return [];
      }

      return [
        {
          id: statement?.id ?? draftId,
          code: statement?.code,
          description: statement?.description ?? undefined,
          effect: statement?.effect ?? (draft?.effect === "allow" ? ("ALLOW" as const) : ("DENY" as const)),
          policy: statement?.policy ?? draft?.policy ?? "",
          outcome: evaluation.outcome,
          comparesAbsent: evaluation.comparesAbsent,
          error: evaluation.error ?? undefined,
          decides: result.withDraft ? evaluation.decidesWithDraft : evaluation.decidesCurrent,
          sources: evaluation.sources,
        },
      ];
    })
    .toSorted(
      (left, right) =>
        Number(right.decides) - Number(left.decides) ||
        outcomeOrder.indexOf(left.outcome) - outcomeOrder.indexOf(right.outcome) ||
        (left.code ?? "").localeCompare(right.code ?? ""),
    );
}

const comparable = (row: StatementRow, column: string) => {
  switch (column) {
    case "effect": {
      return row.effect;
    }
    case "outcome": {
      return String(outcomeOrder.indexOf(row.outcome));
    }
    case "sources": {
      return String(row.sources.length).padStart(4, "0");
    }
    default: {
      return row.code ?? "";
    }
  }
};

function matches(row: StatementRow, column: string, value: string, draftName: string) {
  const typed = value.toLowerCase();

  switch (column) {
    case "effect": {
      return row.effect === value;
    }
    case "outcome": {
      return row.outcome === value;
    }
    case "grantedBy": {
      return row.sources.some(({ role, inheritedBy, groups }) =>
        [role, inheritedBy, ...groups].some((grant) => grant?.name.toLowerCase().includes(typed)),
      );
    }
    default: {
      return (row.code ?? draftName).toLowerCase().includes(typed);
    }
  }
}

/** A result is one complete answer, so filtering, sorting and paging happen here. */
export function visibleRows(
  rows: readonly StatementRow[],
  {
    filters,
    sorting,
    pagination,
    draftName,
  }: { filters: ColumnFiltersState; sorting: SortingState; pagination: PaginationState; draftName: string },
) {
  const matching = rows.filter((row) =>
    filters.every(({ id, value }) => matches(row, id, String(value ?? ""), draftName)),
  );

  const ordered = matching.toSorted((left, right) => {
    for (const { id, desc } of sorting) {
      const order = comparable(left, id).localeCompare(comparable(right, id)) * (desc ? -1 : 1);
      if (order !== 0) {
        return order;
      }
    }

    return 0;
  });

  const start = pagination.pageIndex * pagination.pageSize;

  return { total: ordered.length, page: ordered.slice(start, start + pagination.pageSize) };
}

/** One holder of a Statement, with every way it reaches the User. */
export interface GrantPath {
  key: string;
  holder: { kind: "role" | "group" | "user"; name: string };
  /** Each path names the Groups and inheriting Role from the User outwards; an empty one is a direct grant. */
  paths: { kind: "role" | "group"; name: string }[][];
}

export function grantPaths(sources: StatementRow["sources"]): GrantPath[] {
  const holders = new Map<string, GrantPath>();

  for (const { role, inheritedBy, groups } of sources) {
    const last = groups.at(-1);
    const [kind, grant] = role ? (["role", role] as const) : (["group", last] as const);
    const key = grant ? `${kind}:${grant.id}` : "user";

    const holder = holders.get(key) ?? {
      key,
      holder: grant ? { kind, name: grant.name } : { kind: "user", name: "" },
      paths: [],
    };

    holders.set(key, holder);

    // The User and the Group that holds the Statement are already named as its holder.
    const through = role ? groups : groups.slice(0, -1);
    const seen = through.filter((group, index) => index === 0 || group.id !== through[index - 1]?.id);

    holder.paths.push([
      ...seen.map(({ name }) => ({ kind: "group" as const, name })),
      ...(inheritedBy ? [{ kind: "role" as const, name: inheritedBy.name }] : []),
    ]);
  }

  return [...holders.values()];
}

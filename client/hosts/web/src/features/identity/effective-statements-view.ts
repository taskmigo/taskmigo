import type { ColumnFiltersState, PaginationState, SortingState } from "@tanstack/react-table";
import type { effectiveStatementsEnvelope } from "@taskmigo/protocol";
import type { z } from "zod";

export type Statement = z.infer<typeof effectiveStatementsEnvelope>["data"]["statements"][number];

/** The server returns the whole set, so filtering, sorting and paging happen here over that one response. */
export function visibleStatements(
  statements: readonly Statement[],
  filters: ColumnFiltersState,
  sorting: SortingState,
  pagination: PaginationState,
) {
  const text = (statement: Statement, id: string) => (id === "code" ? statement.code : (statement.description ?? ""));

  const matching = statements.filter((statement) =>
    filters.every(({ id, value }) =>
      text(statement, id)
        .toLowerCase()
        .includes(String(value ?? "").toLowerCase()),
    ),
  );

  const [rule] = sorting;

  const ordered = rule
    ? matching.toSorted((a, b) => text(a, rule.id).localeCompare(text(b, rule.id)) * (rule.desc ? -1 : 1))
    : matching;

  const start = pagination.pageIndex * pagination.pageSize;

  return { total: ordered.length, page: ordered.slice(start, start + pagination.pageSize) };
}

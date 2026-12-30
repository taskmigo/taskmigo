"use client";

import { Table, TableBody, TableHead, TableHeader, TableRow } from "@taskmigo/ui/Table";
import type { ReactNode } from "react";

/** A table of Organizations or Projects: name, key, status and the actions of each row. */
export function NamedScopeTable({
  columns,
  children,
}: {
  columns: { name: string; key: string; status: string; actions: string };
  children: ReactNode;
}) {
  return (
    <Table>
      <TableHeader className="bg-card">
        <TableRow>
          <TableHead>{columns.name}</TableHead>
          <TableHead className="max-md:hidden">{columns.key}</TableHead>
          <TableHead>{columns.status}</TableHead>
          <TableHead>
            <span className="sr-only">{columns.actions}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>{children}</TableBody>
    </Table>
  );
}

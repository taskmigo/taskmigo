"use client";

import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Button } from "@taskmigo/ui/Button";
import { TicketFieldProperties } from "./TicketFieldProperties";
import { useTicketField } from "./ticket-field-queries";

export function TicketFieldDetails({ id }: { id: string }) {
  const query = useTicketField(id);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Ticket field</h1>
      </div>
      {query.isPending && <p role="status">Loading ticket field…</p>}
      {query.isError && (
        <Alert variant="destructive">
          <AlertTitle>Unable to load ticket field</AlertTitle>
          <AlertDescription>
            {query.error.message}
            <Button variant="outline" onClick={() => void query.refetch()}>
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {query.isSuccess && <TicketFieldProperties key={query.data.id} saved={query.data} />}
    </section>
  );
}

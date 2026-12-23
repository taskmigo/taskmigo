"use client";

import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { TicketFieldDetails } from "#/features/ticketing/ticket-fields/TicketFieldDetails.tsx";
import { routes } from "#/routes.ts";

export function TicketFieldPageContent({ id }: { id: string }) {
  return (
    <TicketFieldDetails
      id={id}
      renderTitle={({ title, loading }) => (
        <PageTitle
          parents={[{ page: "ticketFields", href: routes.ticketFields }]}
          page="ticketField"
          title={title}
          loading={loading}
        />
      )}
    />
  );
}

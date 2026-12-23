"use client";

import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { TicketTypeDetails } from "#/features/ticketing/ticket-types/TicketTypeDetails.tsx";
import { routes } from "#/routes.ts";

export function TicketTypePageContent({ id }: { id: string }) {
  return (
    <TicketTypeDetails
      id={id}
      renderTitle={({ title, loading }) => (
        <PageTitle
          parents={[{ page: "ticketTypes", href: routes.ticketTypes }]}
          page="ticketType"
          title={title}
          loading={loading}
        />
      )}
    />
  );
}

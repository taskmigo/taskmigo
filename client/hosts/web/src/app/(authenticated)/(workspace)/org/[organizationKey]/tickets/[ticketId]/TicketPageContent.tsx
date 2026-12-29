"use client";

import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { TicketDetail } from "#/features/ticketing/tickets/TicketDetail.tsx";
import { routes } from "#/routes.ts";

export function TicketPageContent({ id }: { id: string }) {
  return (
    <TicketDetail
      id={id}
      renderTitle={({ title, loading }) => (
        <PageTitle
          parents={[{ page: "tickets", href: routes.tickets }]}
          page="ticket"
          title={title}
          loading={loading}
        />
      )}
    />
  );
}

import { routes } from "#/routes.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { TicketDetail } from "#/features/ticketing/tickets/TicketDetail.tsx";

export default async function TicketPage({ params }: { params: Promise<{ ticketId: string }> }) {
  const { ticketId } = await params;

  return (
    <>
      <PageTitle parents={[{ title: "Tickets", href: routes.tickets }]}>Ticket</PageTitle>
      <TicketDetail id={ticketId} />
    </>
  );
}

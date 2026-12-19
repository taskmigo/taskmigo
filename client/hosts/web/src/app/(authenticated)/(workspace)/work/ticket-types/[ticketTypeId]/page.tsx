import { routes } from "#/routes.ts";
import { PageTitle } from "#/app/_layouts/workspace/PageTitle.tsx";
import { TicketTypeManagementDetails } from "#/features/ticketing/ticket-types/TicketTypesManagement.tsx";

export default async function TicketTypeDetailPage({ params }: { params: Promise<{ ticketTypeId: string }> }) {
  const { ticketTypeId } = await params;

  return (
    <>
      <PageTitle parents={[{ title: "Ticket types", href: routes.ticketTypes }]}>Ticket type</PageTitle>
      <TicketTypeManagementDetails id={ticketTypeId} />
    </>
  );
}
